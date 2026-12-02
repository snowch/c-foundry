# End-to-end SQL tests

Complete Linux example, ready to edit and run in the browser terminal.

## 30.1 End-to-end SQL tests

An end-to-end test starts with supported SQL text and checks its logical table or result effects, while smaller component tests locate failures. Use the independent assembled application caller to check the real student parser and executor, not only this separate fixture.

Also editable and runnable inline in the browser course. Run the deterministic fixture here or with native GCC. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

query passes text through parse and execute; execute checks schema and collects typed results before formatting. The fixture inserts ID7, reads it with SELECT, and independently compares the complete expected Row against both stored and returned values. Four rejected inputs exercise unsupported grammar, schema, duplicate execution and incomplete syntax; every rejection must leave table and prior result fields unchanged. A missing SELECT returns an empty result without changing storage. This is retained in-memory state, not disk persistence or general SQL support. The prior helpers are in named tabs.

### main.c

```c
#include "executor.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>

bool same(Row a,Row b){
  return a.id==b.id&&a.score==b.score&&!strcmp(a.name,b.name);
}
int main(void) {
  Table t={.count=0};Result result={.count=0};
  const Row expected={7,"Ada",90};
  Error e=query(&t,"INSERT INTO people VALUES (7, 'Ada', 90);",&result);
  if(e.stage!=ACCEPTED||t.count!=1||result.count!=0){puts("FAIL insert");return 1;}
  e=query(&t,"SELECT * FROM people WHERE id = 7;",&result);
  if(e.stage!=ACCEPTED||result.count!=1){puts("FAIL select count");return 1;}
  printf("%" PRIu32 " | %s | %" PRIu32 "\n",result.rows[0].id,result.rows[0].name,result.rows[0].score);
  if(!same(result.rows[0],expected)||!same(t.rows[0],expected)){puts("FAIL selected row");return 1;}
  const char *bad[]={"DELETE nonsense","INSERT INTO people VALUES (0, 'Ada', 90);",
                     "INSERT INTO people VALUES (7, 'Other', 0);","INSERT INTO people VALUES (8, 'Ada', 90;"};
  Stage stages[]={GRAMMAR,SCHEMA,EXECUTION,GRAMMAR};
  for(size_t i=0;i<sizeof bad/sizeof bad[0];++i){
    e=query(&t,bad[i],&result);
    if(e.stage!=stages[i]||t.count!=1||result.count!=1||
       !same(t.rows[0],expected)||!same(result.rows[0],expected)){
      printf("FAIL rejection %zu\n",i);return 1;
    }
  }
  e=query(&t,"SELECT * FROM people WHERE id = 99;",&result);
  if(e.stage!=ACCEPTED||result.count!=0||t.count!=1||!same(t.rows[0],expected))return 1;
  puts("SQL contract passed");
  return 0;
}
```

### lexer.c

```c
#include "lexer.h"
#include <stddef.h>

Token next(Lexer *l) {
  while (*l->p == ' ' || *l->p == '\t' || *l->p == '\n' || *l->p == '\r')
    ++l->p;
  l->start = l->p;
  unsigned char ch = (unsigned char)*l->p;
  l->text[0] = 0;
  if (!ch)
    return END;
  if (ch >= '0' && ch <= '9') {
    uint32_t n = 0;
    do {
      unsigned digit = (unsigned)(*l->p - '0');
      if (n > (UINT32_MAX - digit) / 10)
        return BAD;
      n = n * 10 + digit;
      ++l->p;
    } while (*l->p >= '0' && *l->p <= '9');
    l->number = n;
    return NUMBER;
  }
  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {
    size_t n = 0;
    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||
           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {
      if (n + 1 == sizeof l->text)
        return BAD;
      l->text[n++] = *l->p++;
    }
    l->text[n] = 0;
    return WORD;
  }
  ++l->p;
  if (ch == '\'') {
    size_t n = 0;
    for (;;) {
      if (!*l->p)
        return BAD;
      if (*l->p == '\'' && l->p[1] != '\'') {
        ++l->p;
        l->text[n] = 0;
        return STRING;
      }
      if (n + 1 == sizeof l->text)
        return BAD;
      l->text[n++] = *l->p;
      if (*l->p == '\'')
        ++l->p;
      ++l->p;
    }
  }
  switch (ch) {
  case ';':
    return SEMI;
  case '(':
    return LP;
  case ')':
    return RP;
  case ',':
    return COMMA;
  case '*':
    return STAR;
  case '=':
    return EQUAL;
  default:
    return BAD;
  }
}
const char *token_name(Token t) {
  const char *names[] = {"END", "WORD", "NUMBER", "STRING", "SEMI", "LP",
                         "RP", "COMMA", "STAR", "EQUAL", "BAD"};
  return names[t];
}
```

### parser.h

```c
#ifndef PARSER_H
#define PARSER_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "table.h"
typedef enum { INSERT_STMT, SELECT_STMT } Kind;
typedef struct {
  Kind kind;
  Row row;
  bool filtered;
  uint32_t key;
} Statement;

typedef enum { ACCEPTED, LEXICAL, GRAMMAR, SCHEMA, EXECUTION } Stage;
typedef struct { Stage stage; size_t offset; const char *expected; } Error;
const char *stage_name(Stage stage);
bool parse(const char *sql, Statement *out, Error *error);
bool validate(const Statement *s, Error *error);
Error check_or_insert(Table *t, const char *sql);

#endif
```

### executor.h

```c
#ifndef EXECUTOR_H
#define EXECUTOR_H
#include "parser.h"
typedef struct { Row rows[TABLE_CAP]; size_t count; } Result;
Error execute(Table *t, const Statement *s, Result *out);
Error query(Table *t, const char *sql, Result *out);
void order_limit(Result *result, size_t limit);
#endif
```

### executor.c

```c
#include "executor.h"
#include <stdlib.h>

Error execute(Table *t, const Statement *s, Result *out) {
  Error error;
  if (!validate(s, &error)) return error;
  Result result = {.count = 0};
  if (s->kind == INSERT_STMT) {
    Status status = insert_row(t, s->row);
    if (status == DUPLICATE) return (Error){EXECUTION, 0, "new key"};
    if (status == FULL) return (Error){EXECUTION, 0, "available capacity"};
    if (status != OK) return (Error){EXECUTION, 0, "valid row"};
  } else {
    for (size_t i=0; i<t->count; ++i)
      if (!s->filtered || t->rows[i].id == s->key)
        result.rows[result.count++] = t->rows[i];
  }
  *out = result;
  return error;
}

Error query(Table *t, const char *sql, Result *out) {
  Statement s;
  Error error;
  if (!parse(sql, &s, &error)) return error;
  return execute(t, &s, out);
}

int by_score(const void *pa, const void *pb) {
  const Row *a = pa, *b = pb;
  if (a->score != b->score)
    return (a->score > b->score) - (a->score < b->score);
  return (a->id > b->id) - (a->id < b->id);
}

/* Workshop helper: the supported SQL parser does not call this yet. */
void order_limit(Result *result, size_t limit) {
  qsort(result->rows, result->count, sizeof result->rows[0], by_score);
  if (limit < result->count) result->count = limit;
}
```

### table.h

```c
#ifndef TABLE_H
#define TABLE_H
#include <stdint.h>
#include <stddef.h>
enum { TABLE_CAP = 8 };
typedef struct {
  uint32_t id;
  char name[32];
  uint32_t score;
} Row;
typedef struct {
  Row rows[TABLE_CAP];
  size_t count;
} Table;
typedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;
Status insert_row(Table *t, Row row);

void display(const Table *t);
#endif
```

### parser.c

```c
#include "parser.h"
#include "lexer.h"
#include <string.h>

const char *stage_name(Stage stage) {
  const char *names[] = {"accepted", "lexical", "grammar", "schema", "execution"};
  return names[stage];
}
bool match(Lexer *l, Token got, Token want, const char *word,
           const char *sql, Error *error) {
  if (got == want && (!word || strcmp(l->text, word) == 0)) return true;
  *error = (Error){got == BAD ? LEXICAL : GRAMMAR,
                   (size_t)(l->start - sql), word ? word : token_name(want)};
  return false;
}
bool take(Lexer *l, Token want, const char *word, const char *sql, Error *error) {
  return match(l, next(l), want, word, sql, error);
}

bool parse(const char *sql, Statement *out, Error *error) {
  Lexer l = {.p = sql};
  Statement s = {0};
  *error = (Error){ACCEPTED, 0, ""};
  Token first = next(&l);
  if (first == WORD && strcmp(l.text, "INSERT") == 0) {
    s.kind = INSERT_STMT;
    if (!take(&l, WORD, "INTO", sql, error) ||
        !take(&l, WORD, "people", sql, error) ||
        !take(&l, WORD, "VALUES", sql, error) ||
        !take(&l, LP, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;
    s.row.id = l.number;
    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, STRING, NULL, sql, error)) return false;
    memcpy(s.row.name, l.text, strlen(l.text) + 1);
    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;
    s.row.score = l.number;
    if (!take(&l, RP, NULL, sql, error) || !take(&l, SEMI, NULL, sql, error)) return false;
  } else if (first == WORD && strcmp(l.text, "SELECT") == 0) {
    s.kind = SELECT_STMT;
    if (!take(&l, STAR, NULL, sql, error) || !take(&l, WORD, "FROM", sql, error) ||
        !take(&l, WORD, "people", sql, error)) return false;
    Token t = next(&l);
    if (t == WORD && strcmp(l.text, "WHERE") == 0) {
      if (!take(&l, WORD, "id", sql, error) || !take(&l, EQUAL, NULL, sql, error) ||
          !take(&l, NUMBER, NULL, sql, error)) return false;
      s.filtered = true;
      s.key = l.number;
      t = next(&l);
    }
    if (!match(&l, t, SEMI, NULL, sql, error)) return false;
  } else {
    *error = (Error){first == BAD ? LEXICAL : GRAMMAR,
                     (size_t)(l.start - sql), "INSERT or SELECT"};
    return false;
  }
  if (!take(&l, END, NULL, sql, error)) return false;
  *out = s;
  return true;
}
bool validate(const Statement *s, Error *error) {
  *error = (Error){ACCEPTED, 0, ""};
  if (s->kind == SELECT_STMT) return true;
  if (s->kind == INSERT_STMT && s->row.id && s->row.name[0] &&
      memchr(s->row.name, 0, sizeof s->row.name)) return true;
  *error = (Error){SCHEMA, 0, "valid kind, positive inserted ID and terminated nonempty name"};
  return false;
}

Error check_or_insert(Table *t, const char *sql) {
  Statement s = {0};
  Error error;
  if (!parse(sql, &s, &error) || !validate(&s, &error)) return error;
  if (s.kind == INSERT_STMT) {
    Status status = insert_row(t, s.row);
    if (status == DUPLICATE) error = (Error){EXECUTION, 0, "new key"};
    else if (status == FULL) error = (Error){EXECUTION, 0, "available capacity"};
    else if (status != OK) error = (Error){EXECUTION, 0, "valid row"};
  }
  return error;
}
```

### lexer.h

```c
#ifndef LEXER_H
#define LEXER_H
#include <stdint.h>
typedef enum {
  END,
  WORD,
  NUMBER,
  STRING,
  SEMI,
  LP,
  RP,
  COMMA,
  STAR,
  EQUAL,
  BAD
} Token;
typedef struct {
  const char *p;
  char text[32];
  uint32_t number;
  const char *start;
} Lexer;
Token next(Lexer *l);
const char *token_name(Token t);

#endif
```

### table.c

```c
#include "table.h"
#include <string.h>
#include <inttypes.h>
#include <stdio.h>

int find_row(const Table *t, uint32_t id) {
  for (size_t i = 0; i < t->count; ++i)
    if (t->rows[i].id == id)
      return (int)i;
  return -1;
}
Status insert_row(Table *t, Row row) {
  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)
    return INVALID;
  if (find_row(t, row.id) >= 0)
    return DUPLICATE;
  if (t->count == TABLE_CAP)
    return FULL;
  t->rows[t->count++] = row;
  return OK;
}

void display(const Table *t) {
  for (size_t i=0; i<t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id,t->rows[i].name,t->rows[i].score);
}
```

**Predict before running:** What must remain unchanged after each of the four rejected input strings?

Output:

```text
7 | Ada | 90
SQL contract passed
```

INSERT accepts, SELECT returns one copied Row 7/Ada/90. The independent expected record is compared before checking four rejected stages and a valid no-match SELECT. The pass line requires the exact statuses and full logical fields, not merely count one.

**Watch for:** A parser-only test cannot establish that the executor interprets the statement correctly.

**Check:** Which layers does an end-to-end query test cross?

1. Parsing, validation, and execution/storage
2. Only token classification

<details><summary>Answer</summary>

Parsing, validation, and execution/storage. The observed result depends on the complete request path.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/ship/1). Change only the score in the INSERT SQL string from 90 to 95; leave const Row expected unchanged. Predict the actual selected row and named FAIL selected row. Run. Then independently specify the new expected Row score 95, change its initializer and rerun for the pass line. Unsupported syntax and rejected operations must still preserve the specified row.

**Extend the example:** Use the earlier execution contract fixture for a full table and duplicate/invalid rejection, including complete logical result preservation. Distinguish in-memory query testing from the later file fixture.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)

Native source: `native/examples/ship-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

