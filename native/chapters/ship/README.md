# Chapter 30: Final project: ship your database

Part 6: Make the database faster and more reliable. Teaching baseline: C17.

Test the supported in-memory SQL path, generated grammar properties, committed log prefixes, actual operation counts, resource ownership and a flat-file release fixture. Package reproducible source, feature limits, test commands and independently specified artifact bytes. These separate bounded teaching components do not automatically form an integrated SQL server, disk B+ tree or durable concurrent transaction engine. Prior parser, execution, persistence and recovery lessons are prerequisites; the GDB repair is optional. At the capstone, assemble your eight learner-owned modules into a bounded application and verify the complete current-version archive.

## Outcomes

- Exercise complete query paths and generated state transitions.
- Test interruption boundaries and audit resource ownership.
- Package files and limitations with reproducible commands.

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

## 30.2 Property tests and fuzzing the parser

Property tests check stated invariants across varied inputs. This bounded deterministic generator tests known valid and incomplete grammar shapes with independent expectations. Retain explicit independent expected statuses and rows when integrating the application; varied input tests do not establish correctness for every possible string.

Also editable and runnable inline in the browser course. Run the deterministic fixture here or with native GCC. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

With seed 17, uint32_t arithmetic intentionally wraps. Each iteration chooses a bounded positive ID, score and one of three fixed names. Four shapes alternate: valid INSERT, valid filtered SELECT, missing semicolon, and unsupported explicit projection. snprintf is checked within 96 bytes. Shape determines expected acceptance independently of parse. Accepted statements must match typed fields and validate; rejected statements must report grammar status and preserve a fully initialized sentinel. Counters distinguish accepted, rejected, preserved and verified cases. This is a defensive correctness fixture for the supplied parser, not exhaustive input coverage or evidence of absence of all memory errors. Native sanitizer checks cover selected executions; separate earlier state-machine tests check table mutations.

### main.c

```c
#include "parser.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>

bool same_statement(Statement a,Statement b){
  return a.kind==b.kind&&a.filtered==b.filtered&&a.key==b.key&&
    a.row.id==b.row.id&&a.row.score==b.row.score&&!strcmp(a.row.name,b.row.name);
}
int main(void) {
  uint32_t rng=17;
  size_t accepted=0,rejected=0,preserved=0,verified=0;
  const char *names[]={"Ada","Grace","Ken"};
  for(unsigned n=0;n<256;++n){
    rng=rng*UINT32_C(1664525)+UINT32_C(1013904223);
    uint32_t id=1+rng%100,score=(rng>>16)%1000;
    const char *name=names[(rng>>8)%3];
    unsigned shape=n%4;
    char text[96];
    int len;
    if(shape==0||shape==2)
      len=snprintf(text,sizeof text,"INSERT INTO people VALUES (%" PRIu32 ", '%s', %" PRIu32 ")%s",
                   id,name,score,shape==0?";":"");
    else len=snprintf(text,sizeof text,"SELECT %s FROM people WHERE id = %" PRIu32 ";",
                      shape==1?"*":"name",id);
    if(len<0||(size_t)len>=sizeof text)return 1;
    Statement sentinel={SELECT_STMT,{77,"Keep",88},true,99},out=sentinel;
    Error error;
    bool parsed=parse(text,&out,&error);
    bool should_accept=shape<2;
    if(parsed!=should_accept || (!parsed&&(!same_statement(out,sentinel)||error.stage!=GRAMMAR))){
      printf("FAIL seed=17 case=%u input=[%s]\n",n,text);return 1;
    }
    if(parsed){
      ++accepted;
      bool typed=shape==0?(out.kind==INSERT_STMT&&out.row.id==id&&out.row.score==score&&!strcmp(out.row.name,name)):
                 (out.kind==SELECT_STMT&&out.filtered&&out.key==id);
      if(!typed||!validate(&out,&error)){printf("FAIL typed case=%u\n",n);return 1;}
    }else {++rejected;++preserved;}
    ++verified;
  }
  printf("generated_cases=%zu accepted=%zu rejected=%zu preserved=%zu verified=%zu\n",
         accepted+rejected,accepted,rejected,preserved,verified);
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
```

**Predict before running:** How many of the four generated grammar shapes are expected to be accepted?

Output:

```text
generated_cases=256 accepted=128 rejected=128 preserved=128 verified=256
```

Four known shapes are exercised equally across 256 deterministic cases. Exactly 128 are valid and 128 intentionally incomplete/unsupported; each rejection retains the sentinel and each acceptance is checked against the generated values. A mismatch prints the case index and seed or typed failure. The pass count is evidence for these checks only.

**Watch for:** Random input testing is a supplement to grammar-specific boundary cases, not a replacement.

**Check:** Does a clean fuzz run prove the parser correct?

1. Yes
2. No

<details><summary>Answer</summary>

No. Only finitely many generated paths were exercised.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/ship/2). Change n<256 to n<512. Predict 512 generated/verified cases and 256 accepted, rejected and preserved. Run and explain why the count is not a proof of all possible parser behavior.

**Extend the example:** Add a new normal supported grammar fixture with its own expected typed fields and a separate rejected incomplete grammar case. Specify the expected stage first. Use the earlier parsing and execution contract tests for numeric boundaries and logical table results.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: libFuzzer (included in the explanation above) — Compare a native coverage-guided fuzzing engine with the bounded deterministic parser fixture.
- Course notes: instrumentation (included in the explanation above) — Read what each sanitizer observes and which runtime/toolchain it needs.

**Optional further reading (internet required):**

- [LLVM documentation: libFuzzer](https://llvm.org/docs/LibFuzzer.html)
- [GCC manual: instrumentation](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html)

Native source: `native/examples/ship-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 30.3 Fault injection and recovery tests

A deterministic interruption test checks which byte prefixes contain a complete commit. This models prefixes, not actual crashes. The assembled application delegates recovery to your accepted replay module and rebuilds access snapshots after committed changes.

Also editable and runnable inline in the browser course. Run the deterministic fixture here or with native GCC. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

The independent 24-byte fixture uses BEGIN1, SET42, COMMIT1. At every prefix 0 through 24, compare recovered value, explicit status and processed offset with the independently stated contract: zero before length24, committed score at 24; incomplete record versus open transaction versus complete boundary. It does not simulate reordered writes, device faults, complete-record corruption, physical power loss or acknowledgement delivery. A complete recoverable commit can exist without a client receiving acknowledgement.

### main.c

```c
#include "wal.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  const unsigned char log[24]={[0]=1,[1]=1,[8]=2,[9]=1,[12]=42,[16]=3,[17]=1};
  const uint32_t expected_commit=42;
  for(size_t n=0;n<=sizeof log;++n){
    uint32_t expected=n<24?0:expected_commit;
    ReplayStatus status=n%8?SHORT_TAIL:n%24?OPEN_TX:REPLAY_OK;
    Replay got=recover(log,n,0);
    if(got.value!=expected||got.status!=status||got.stop!=n-n%8){
      printf("FAIL prefix=%zu expected=%" PRIu32 " actual=%" PRIu32 " status=%s\n",
             n,expected,got.value,replay_name(got.status));return 1;
    }
  }
  puts("25 interruption boundaries passed");
  return 0;
}
```

### wal.h

```c
#ifndef WAL_H
#define WAL_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <limits.h>
_Static_assert(CHAR_BIT==8,"log requires eight-bit bytes");
enum { BEGIN_REC=1,SET_REC=2,COMMIT_REC=3,LOG_BYTES=8 };
typedef enum { REPLAY_OK,SHORT_TAIL,OPEN_TX,INVALID_RECORD } ReplayStatus;
typedef struct { uint32_t value;size_t stop;ReplayStatus status; } Replay;
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value);
Replay recover(const unsigned char *log,size_t length,uint32_t base);
const char *replay_name(ReplayStatus status);
#endif
```

### wal.c

```c
#include "wal.h"
#include <string.h>

static void put32(unsigned char *out,uint32_t value) {
  for(unsigned i=0;i<4;++i)out[i]=(unsigned char)(value>>(8*i));
}
static uint32_t get32(const unsigned char *in) {
  uint32_t value=0;
  for(unsigned i=0;i<4;++i)value|=(uint32_t)in[i]<<(8*i);
  return value;
}
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value) {
  if(kind<BEGIN_REC||kind>COMMIT_REC||!tx||tx>255||
     (kind!=SET_REC&&value!=0))return false;
  unsigned char bytes[LOG_BYTES]={0};
  bytes[0]=(unsigned char)kind;bytes[1]=(unsigned char)tx;put32(bytes+4,value);
  memcpy(out,bytes,LOG_BYTES);
  return true;
}
Replay recover(const unsigned char *log,size_t length,uint32_t base) {
  unsigned active=0;uint32_t pending=base;
  size_t at=0;
  while(length-at>=LOG_BYTES){
    const unsigned char *r=log+at;
    uint32_t value=get32(r+4);
    if(!r[1]||r[2]||r[3]||(r[0]!=SET_REC&&value!=0))
      return (Replay){base,at,INVALID_RECORD};
    if(r[0]==BEGIN_REC){
      if(active)return (Replay){base,at,INVALID_RECORD};
      active=r[1];pending=base;
    }else if(r[0]==SET_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      pending=value;
    }else if(r[0]==COMMIT_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      base=pending;active=0;
    }else return (Replay){base,at,INVALID_RECORD};
    at+=LOG_BYTES;
  }
  return (Replay){base,at,at!=length?SHORT_TAIL:active?OPEN_TX:REPLAY_OK};
}
const char *replay_name(ReplayStatus status) {
  const char *names[]={"ok","short tail","open transaction","invalid record"};
  return names[status];
}
```

**Predict before running:** Which prefix first contains the complete COMMIT?

Output:

```text
25 interruption boundaries passed
```

Offsets 0–7 contain BEGIN, 8–15 SET, 16–23 COMMIT. Prefix length23 is missing one COMMIT byte, so cannot publish. The pass line follows all 25 independent status/value/offset assertions.

**Original committed transaction’s prefix boundaries**

| Prefix length | Last complete record(s) | Value | Status |
| --- | --- | --- | --- |
| 0 | none | 0 | ok |
| 8 | BEGIN | 0 | open transaction |
| 16 | SET | 0 | open transaction |
| 23 | partial COMMIT not processed | 0 | short tail |
| 24 | COMMIT | 42 | ok |

**Watch for:** Killing a process at one convenient point does not cover all interruption boundaries.

**Check:** In the original 24-byte transaction log, which prefixes may recover the committed value 42?

1. Only the prefix containing the full commit record
2. Every prefix containing the SET value

<details><summary>Answer</summary>

Only the prefix containing the full commit record. Uncommitted records cannot establish acknowledged transaction state.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/ship/3). Change only byte initializer [12]=42 to [12]=17. Predict and run the named failure at prefix 24 because the separate expected_commit remains 42. Then independently specify the new expected value 17 and update expected_commit; rerun. Keep a baseline test for 42 in a separate case.

**Extend the example:** Use the previous recovery workshop’s native/chapters/recovery/wal-contract.c for two committed transactions and an incomplete third, all byte prefixes and invalid full-record statuses. These are controlled in-memory tests, not durable failure certification.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.
- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.

**Optional further reading (internet required):**

- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)
- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)

**Use the documentation (optional):** Can a finite fault-injection test prove durability for every filesystem and device?

<details><summary>Compare your answer</summary>

No. It checks modeled failures on selected targets. Publish the tested failure model and retain independent invariants; stronger storage guarantees need additional evidence.

</details>

Native source: `native/examples/ship-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 30.4 Counting scan work before benchmarking

Count actual search comparisons on growing datasets before measuring time. A benchmark needs a valid workload, correctness, a defined measured region and repeats. The capstone returns counted proxy work and copied rows from a fresh plan; it does not measure native execution speed.

Also editable and runnable inline in the browser course. Run this deterministic fixture here. Use Browser Linux for compiler comparisons; optional sanitizer and hardware-timing guidance is separate from the required browser lab.

The fixture initializes arrays of eight and 32 distinct positive IDs, then performs an actual absent-key scan. find increments comparisons immediately before each equality test and returns false only after all entries. The independent expectation is not found and comparisons==n. These are algorithm-level observed comparisons, not hardware instruction counts, cache reads or timings; compilers may optimize the implementation. The 128-row local dataset is separate from the eight-row teaching database.

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
enum { MAX_ROWS=128 };
bool find(const int *rows,size_t n,int key,size_t *comparisons) {
  *comparisons=0;
  for(size_t i=0;i<n;++i){
    ++*comparisons;
    if(rows[i]==key)return true;
  }
  return false;
}
int main(void) {
  size_t limit=32;
  int ids[MAX_ROWS];
  for(size_t n=8;n<=limit&&n<=MAX_ROWS;n*=4){
    for(size_t i=0;i<n;++i)ids[i]=(int)i+1;
    size_t comparisons;
    bool found=find(ids,n,-1,&comparisons);
    if(found||comparisons!=n)return 1;
    printf("rows=%zu absent_scan_comparisons=%zu found=%d\n",n,comparisons,found);
  }
  return 0;
}
```

**Predict before running:** How many comparisons does an absent search of 128 initialized IDs need?

Output:

```text
rows=8 absent_scan_comparisons=8 found=0
rows=32 absent_scan_comparisons=32 found=0
```

The absent key -1 requires eight and then 32 comparisons; the larger array has four times the elements and comparisons. Dataset construction and printing are outside the counted search. No wall-clock time is measured.

**Watch for:** Printing from the measured inner loop can dominate the operation you intended to measure.

**Check:** What should be excluded from a query-only timing region?

1. The actual query operation
2. Dataset construction and result formatting

<details><summary>Answer</summary>

Dataset construction and result formatting. Preparation and reporting answer different performance questions.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/ship/4). Change limit=32 to limit=128. Predict the additional rows=128 absent_scan_comparisons=128 found=0 line. Run and explain why the result remains absent.

**Extend the example:** For a separate native timing experiment, first validate results on an appropriately larger workload, use a monotonic timer around only the search operations, repeat and warm up, prevent elimination through consumed results, and report compiler flags, machine/environment and distribution. Do not present browser/guest timing as native cache performance.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: Big O (included in the explanation above) — Read an asymptotic bound as a growth claim, not an exact operation count.
- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.

**Optional further reading (internet required):**

- [NIST DADS: Big O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)
- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)

Native source: `native/examples/ship-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 30.5 Memory and resource audits

Identify which code owns each resource, who borrows it and how success/failure paths release it. Keep tentative outputs local until success and retain actual file and recovery status domains in the assembled application.

roundtrip obtains one temporary FILE from open; failure means no close is owed. Its save, seek and load operations borrow that stream and short-circuit on failure. After a successful open, close is attempted exactly once regardless of earlier status; only the successful complete sequence publishes the candidate table. Failed fclose may report delivery error, but the pointer is not retried. Embedded rows need no heap cleanup. The single-file main is near the top and established codec helpers follow it. Native injected failure tests verify cleanup attempts; successful close and equality are not physical durability.

### main.c

```c
#include <limits.h>
#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>
_Static_assert(CHAR_BIT == 8, "TDB1 requires eight-bit bytes");
enum { ROW_BYTES = 40, HEADER_BYTES = 8 };
typedef struct {
  uint32_t id;
  char name[32];
  uint32_t score;
} Row;
bool encode_row(unsigned char *out, const Row *row);
bool decode_row(const unsigned char *in, size_t n, Row *out);
#include <stdio.h>
enum { TABLE_CAP = 8 };
typedef struct { Row rows[TABLE_CAP]; size_t count; } Table;
typedef enum { OK, DUPLICATE, FULL, INVALID } Status;
typedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,
               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;
Status insert_row(Table *t, Row row);
bool same_rows(const Table *a, const Table *b);
void display(const Table *t);
bool save(FILE *f, const Table *table);
LoadStatus load(FILE *f, Table *out);
const char *load_name(LoadStatus status);
#include <inttypes.h>
#include <string.h>

typedef struct {
  FILE *(*open)(void);
  bool (*save)(FILE*,const Table*);
  bool (*seek)(FILE*);
  bool (*load)(FILE*,Table*);
  bool (*close)(FILE*);
} ResourceOps;
bool roundtrip(const Table *source,Table *out,const ResourceOps *ops);
extern const ResourceOps actual_ops;

int main(void) {
  Table source={.count=0},copy={.count=0};
  if(insert_row(&source,(Row){1,"Ada",90})!=OK)return 1;
  if(!roundtrip(&source,&copy,&actual_ops)||!same_rows(&source,&copy))return 1;
  printf("stream_closed=1 rows=%zu equal=1\n",copy.count);
  return 0;
}

#include <string.h>

void put32(unsigned char *out, uint32_t value) {
  for (unsigned i = 0; i < 4; ++i)
    out[i] = (unsigned char)(value >> (8 * i));
}
uint32_t get32(const unsigned char *in) {
  uint32_t value = 0;
  for (unsigned i = 0; i < 4; ++i)
    value |= (uint32_t)in[i] << (8 * i);
  return value;
}
bool encode_row(unsigned char *out, const Row *row) {
  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])
    return false;
  memset(out, 0, ROW_BYTES);
  put32(out, row->id);
  memcpy(out + 4, row->name, strlen(row->name));
  put32(out + 36, row->score);
  return true;
}
bool decode_row(const unsigned char *in, size_t n, Row *out) {
  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)
    return false;
  Row row = {0};
  row.id = get32(in);
  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));
  row.score = get32(in + 36);
  *out = row;
  return true;
}
#include <inttypes.h>
#include <string.h>

Status insert_row(Table *t, Row row) {
  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;
  for (size_t i=0; i<t->count; ++i)
    if (t->rows[i].id == row.id) return DUPLICATE;
  if (t->count == TABLE_CAP) return FULL;
  t->rows[t->count++] = row;
  return OK;
}
bool same_rows(const Table *a, const Table *b) {
  if (a->count != b->count) return false;
  for (size_t i=0; i<a->count; ++i)
    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||
        strcmp(a->rows[i].name,b->rows[i].name)) return false;
  return true;
}
void display(const Table *t) {
  for (size_t i=0; i<t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id,t->rows[i].name,t->rows[i].score);
}
bool save(FILE *f, const Table *table) {
  if (table->count > TABLE_CAP) return false;
  unsigned char bytes[TABLE_CAP][ROW_BYTES];
  for (size_t i=0; i<table->count; ++i) {
    if (!encode_row(bytes[i],&table->rows[i])) return false;
    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;
  }
  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};
  header[6]=(unsigned char)table->count;
  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;
  for (size_t i=0; i<table->count; ++i)
    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;
  return fflush(f)==0;
}
LoadStatus load(FILE *f, Table *out) {
  unsigned char header[HEADER_BYTES];
  if (fread(header,1,sizeof header,f)!=sizeof header)
    return ferror(f)?IO_ERROR:SHORT_HEADER;
  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||
      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)
    return BAD_HEADER;
  Table table={.count=0};
  for (size_t i=0; i<header[6]; ++i) {
    unsigned char bytes[ROW_BYTES];
    Row row;
    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;
    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;
    Status status=insert_row(&table,row);
    if (status==DUPLICATE) return DUPLICATE_ROW;
    if (status!=OK) return BAD_ROW;
  }
  if (fgetc(f)!=EOF) return TRAILING;
  if (ferror(f)) return IO_ERROR;
  *out=table;
  return LOAD_OK;
}
const char *load_name(LoadStatus status) {
  const char *names[]={"ok","short header","bad header","short row","bad row","duplicate row","trailing byte","I/O error"};
  return names[status];
}

static bool seek_start(FILE *f){return fseek(f,0,SEEK_SET)==0;}
static bool load_table(FILE *f,Table *out){return load(f,out)==LOAD_OK;}
static bool close_stream(FILE *f){return fclose(f)==0;}
const ResourceOps actual_ops={tmpfile,save,seek_start,load_table,close_stream};
bool roundtrip(const Table *source,Table *out,const ResourceOps *ops){
  FILE *f=ops->open();
  if(!f)return false;
  Table candidate={.count=0};
  bool ok=ops->save(f,source)&&ops->seek(f)&&ops->load(f,&candidate);
  bool closed=ops->close(f);
  if(!ok||!closed)return false;
  *out=candidate;return true;
}
```

**Predict before running:** How many close attempts are owed after a successful open even if the save fails?

Output:

```text
stream_closed=1 rows=1 equal=1
```

The checked insertion stores Ada. The sequence writes and seeks back on the same stream, then decodes, closes and compares all logical row fields. Only success prints stream_closed=1 rows=1 equal=1.

**Watch for:** A successful allocation or fopen introduces an obligation even when a later operation fails.

**Check:** Does an I/O error remove the caller’s close obligation?

1. No
2. Yes

<details><summary>Answer</summary>

No. Ownership remains until the resource is released.

</details>

**Try:** Edit the example in Browser Linux.  Open native/examples/ship-5/main.c in Browser Linux. Add if(insert_row(&source,(Row){2,"Grace",80})!=OK)return 1; immediately before roundtrip. Predict stream_closed=1 rows=2 equal=1, then Run edited source in Linux. The stream is still closed once.

**Extend the example:** Run make check-examples PART=6 in Browser Linux. Inspect native/chapters/ship/resource-contract.c in the source editor. The independent native fixture injects open/save/seek/load/close failures and checks exact close-attempt counts plus preserved caller output; expect PASS resource contract; failure stages=5. It does not destructively fail real storage.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory
- Course notes: instrumentation (included in the explanation above) — Read what each sanitizer observes and which runtime/toolchain it needs.

**Optional further reading (internet required):**

- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)
- [GCC manual: instrumentation](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html)

Native source: `native/examples/ship-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 30.6 File-format documentation and compatibility

A stable byte format has an explicit version contract independent of C struct declaration or compiler layout. The assembled app uses the explicit TDB3 and TDL1 contracts from its earlier modules; do not write raw struct bytes.

The current flat-file loader accepts version 1; a version2 header is unsupported. The fixture begins with a known nonempty live table, calls load and independently compares full logical fields after rejection. A version1 header with matching width/count/reserved and no rows is a valid empty file. A migration needs the correct old decoder, separate new output, verification and a specified publication protocol; this example implements no migration or atomic replacement.

### main.c

```c
#include <limits.h>
#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>
_Static_assert(CHAR_BIT == 8, "TDB1 requires eight-bit bytes");
enum { ROW_BYTES = 40, HEADER_BYTES = 8 };
typedef struct {
  uint32_t id;
  char name[32];
  uint32_t score;
} Row;
bool encode_row(unsigned char *out, const Row *row);
bool decode_row(const unsigned char *in, size_t n, Row *out);
#include <stdio.h>
enum { TABLE_CAP = 8 };
typedef struct { Row rows[TABLE_CAP]; size_t count; } Table;
typedef enum { OK, DUPLICATE, FULL, INVALID } Status;
typedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,
               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;
Status insert_row(Table *t, Row row);
bool same_rows(const Table *a, const Table *b);
void display(const Table *t);
bool save(FILE *f, const Table *table);
LoadStatus load(FILE *f, Table *out);
const char *load_name(LoadStatus status);
#include <inttypes.h>
#include <string.h>

int main(void) {
  unsigned char header[8]={0x54,0x44,0x42,0x31,2,40,0,0};
  FILE *f=tmpfile();
  if(!f)return 1;
  if(fwrite(header,1,sizeof header,f)!=sizeof header||fseek(f,0,SEEK_SET)!=0){fclose(f);return 1;}
  Table live={.count=0};
  if(insert_row(&live,(Row){9,"Keep",1})!=OK){fclose(f);return 1;}
  Table before=live;
  LoadStatus status=load(f,&live);
  if(fclose(f)!=0)return 1;
  bool kept=same_rows(&live,&before);
  printf("version=%u rejected=%d status=%s retained=%d rows=%zu\n",
         (unsigned)header[4],status!=LOAD_OK,load_name(status),kept,live.count);
  if(header[4]==1)return !(status==LOAD_OK&&live.count==0);
  return !(status==BAD_HEADER&&kept);
}

#include <string.h>

void put32(unsigned char *out, uint32_t value) {
  for (unsigned i = 0; i < 4; ++i)
    out[i] = (unsigned char)(value >> (8 * i));
}
uint32_t get32(const unsigned char *in) {
  uint32_t value = 0;
  for (unsigned i = 0; i < 4; ++i)
    value |= (uint32_t)in[i] << (8 * i);
  return value;
}
bool encode_row(unsigned char *out, const Row *row) {
  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])
    return false;
  memset(out, 0, ROW_BYTES);
  put32(out, row->id);
  memcpy(out + 4, row->name, strlen(row->name));
  put32(out + 36, row->score);
  return true;
}
bool decode_row(const unsigned char *in, size_t n, Row *out) {
  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)
    return false;
  Row row = {0};
  row.id = get32(in);
  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));
  row.score = get32(in + 36);
  *out = row;
  return true;
}
#include <inttypes.h>
#include <string.h>

Status insert_row(Table *t, Row row) {
  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;
  for (size_t i=0; i<t->count; ++i)
    if (t->rows[i].id == row.id) return DUPLICATE;
  if (t->count == TABLE_CAP) return FULL;
  t->rows[t->count++] = row;
  return OK;
}
bool same_rows(const Table *a, const Table *b) {
  if (a->count != b->count) return false;
  for (size_t i=0; i<a->count; ++i)
    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||
        strcmp(a->rows[i].name,b->rows[i].name)) return false;
  return true;
}
void display(const Table *t) {
  for (size_t i=0; i<t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id,t->rows[i].name,t->rows[i].score);
}
bool save(FILE *f, const Table *table) {
  if (table->count > TABLE_CAP) return false;
  unsigned char bytes[TABLE_CAP][ROW_BYTES];
  for (size_t i=0; i<table->count; ++i) {
    if (!encode_row(bytes[i],&table->rows[i])) return false;
    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;
  }
  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};
  header[6]=(unsigned char)table->count;
  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;
  for (size_t i=0; i<table->count; ++i)
    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;
  return fflush(f)==0;
}
LoadStatus load(FILE *f, Table *out) {
  unsigned char header[HEADER_BYTES];
  if (fread(header,1,sizeof header,f)!=sizeof header)
    return ferror(f)?IO_ERROR:SHORT_HEADER;
  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||
      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)
    return BAD_HEADER;
  Table table={.count=0};
  for (size_t i=0; i<header[6]; ++i) {
    unsigned char bytes[ROW_BYTES];
    Row row;
    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;
    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;
    Status status=insert_row(&table,row);
    if (status==DUPLICATE) return DUPLICATE_ROW;
    if (status!=OK) return BAD_ROW;
  }
  if (fgetc(f)!=EOF) return TRAILING;
  if (ferror(f)) return IO_ERROR;
  *out=table;
  return LOAD_OK;
}
const char *load_name(LoadStatus status) {
  const char *names[]={"ok","short header","bad header","short row","bad row","duplicate row","trailing byte","I/O error"};
  return names[status];
}
```

**Predict before running:** What is the difference between the version2 and version1 interpretations of this otherwise identical eight-byte header?

Output:

```text
version=2 rejected=1 status=bad header retained=1 rows=1
```

Magic and width are valid; version2 is rejected before any table publication. ID9 Keep score1 remains intact. Version1 with count0 would instead be accepted and replace the live table with zero rows.

**Watch for:** Changing a format version without a decoder or explicit rejection policy leaves compatibility undefined.

**Check:** What should a migration write to first?

1. The only existing file in place without recovery
2. A separate verified new-format file

<details><summary>Answer</summary>

A separate verified new-format file. The old valid state should remain available if conversion fails.

</details>

**Try:** Edit the example in Browser Linux.  In native/examples/ship-6/main.c change header[4] (the fifth initializer) from 2 to 3 and run: rejection and retained sentinel stay true. Restore; change to 1 for a separate valid empty file and expect rejected=0 status=ok retained=0 rows=0.

**Extend the example:** Compare the independent persistence fixture’s wrong width, reserved, count and complete valid file checks. A real migration must preserve the original file until the new artifact is independently verified.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/ship-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 30.7 Exportable database files and a browser demonstration

Package source, reproducible build/check instructions, supported behavior, format specification and an independently verifiable export. Export all eight edited learner modules and verify the assembled journey in a separate restored current-version workspace.

This fixture uses the bounded flat TDB1 codec and a temporary stream: it independently specifies both rows and all 88 file bytes, checks exact bytes and EOF, reloads the table and verifies all logical fields after close. It is not a named export or assembled database. The named export from persistence-5 and the separately bundled TinyDB CLI have distinct contracts; do not claim general SQL, disk B+ trees, WAL or concurrency from these fixtures. The release checklist names the precise artifact, independent validator and environment/feature limits.

### main.c

```c
#include <limits.h>
#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>
_Static_assert(CHAR_BIT == 8, "TDB1 requires eight-bit bytes");
enum { ROW_BYTES = 40, HEADER_BYTES = 8 };
typedef struct {
  uint32_t id;
  char name[32];
  uint32_t score;
} Row;
bool encode_row(unsigned char *out, const Row *row);
bool decode_row(const unsigned char *in, size_t n, Row *out);
#include <stdio.h>
enum { TABLE_CAP = 8 };
typedef struct { Row rows[TABLE_CAP]; size_t count; } Table;
typedef enum { OK, DUPLICATE, FULL, INVALID } Status;
typedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,
               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;
Status insert_row(Table *t, Row row);
bool same_rows(const Table *a, const Table *b);
void display(const Table *t);
bool save(FILE *f, const Table *table);
LoadStatus load(FILE *f, Table *out);
const char *load_name(LoadStatus status);
#include <inttypes.h>
#include <string.h>

int main(void) {
  Table source={.count=0},copy={.count=0};
  if(insert_row(&source,(Row){1,"Ada",90})!=OK||insert_row(&source,(Row){2,"Grace",80})!=OK)return 1;
  const Table expected={.rows={{1,"Ada",90},{2,"Grace",80}},.count=2};
  const unsigned char expected_bytes[88]={
    [0]=0x54,[1]=0x44,[2]=0x42,[3]=0x31,[4]=1,[5]=40,[6]=2,
    [8]=1,[12]=0x41,[13]=0x64,[14]=0x61,[44]=90,
    [48]=2,[52]=0x47,[53]=0x72,[54]=0x61,[55]=0x63,[56]=0x65,[84]=80
  };
  FILE *f=tmpfile();
  if(!f)return 1;
  unsigned char got[sizeof expected_bytes];
  bool ok=save(f,&source)&&fseek(f,0,SEEK_SET)==0&&
    fread(got,1,sizeof got,f)==sizeof got&&fgetc(f)==EOF&&!ferror(f)&&
    !memcmp(got,expected_bytes,sizeof got)&&fseek(f,0,SEEK_SET)==0&&load(f,&copy)==LOAD_OK;
  bool closed=fclose(f)==0;
  if(!ok||!closed||!same_rows(&copy,&expected)||!same_rows(&source,&expected))return 1;
  printf("release fixture rows=%zu bytes=%zu equal=1 exact=1\n",copy.count,sizeof expected_bytes);
  return 0;
}

#include <string.h>

void put32(unsigned char *out, uint32_t value) {
  for (unsigned i = 0; i < 4; ++i)
    out[i] = (unsigned char)(value >> (8 * i));
}
uint32_t get32(const unsigned char *in) {
  uint32_t value = 0;
  for (unsigned i = 0; i < 4; ++i)
    value |= (uint32_t)in[i] << (8 * i);
  return value;
}
bool encode_row(unsigned char *out, const Row *row) {
  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])
    return false;
  memset(out, 0, ROW_BYTES);
  put32(out, row->id);
  memcpy(out + 4, row->name, strlen(row->name));
  put32(out + 36, row->score);
  return true;
}
bool decode_row(const unsigned char *in, size_t n, Row *out) {
  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)
    return false;
  Row row = {0};
  row.id = get32(in);
  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));
  row.score = get32(in + 36);
  *out = row;
  return true;
}
#include <inttypes.h>
#include <string.h>

Status insert_row(Table *t, Row row) {
  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;
  for (size_t i=0; i<t->count; ++i)
    if (t->rows[i].id == row.id) return DUPLICATE;
  if (t->count == TABLE_CAP) return FULL;
  t->rows[t->count++] = row;
  return OK;
}
bool same_rows(const Table *a, const Table *b) {
  if (a->count != b->count) return false;
  for (size_t i=0; i<a->count; ++i)
    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||
        strcmp(a->rows[i].name,b->rows[i].name)) return false;
  return true;
}
void display(const Table *t) {
  for (size_t i=0; i<t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id,t->rows[i].name,t->rows[i].score);
}
bool save(FILE *f, const Table *table) {
  if (table->count > TABLE_CAP) return false;
  unsigned char bytes[TABLE_CAP][ROW_BYTES];
  for (size_t i=0; i<table->count; ++i) {
    if (!encode_row(bytes[i],&table->rows[i])) return false;
    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;
  }
  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};
  header[6]=(unsigned char)table->count;
  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;
  for (size_t i=0; i<table->count; ++i)
    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;
  return fflush(f)==0;
}
LoadStatus load(FILE *f, Table *out) {
  unsigned char header[HEADER_BYTES];
  if (fread(header,1,sizeof header,f)!=sizeof header)
    return ferror(f)?IO_ERROR:SHORT_HEADER;
  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||
      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)
    return BAD_HEADER;
  Table table={.count=0};
  for (size_t i=0; i<header[6]; ++i) {
    unsigned char bytes[ROW_BYTES];
    Row row;
    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;
    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;
    Status status=insert_row(&table,row);
    if (status==DUPLICATE) return DUPLICATE_ROW;
    if (status!=OK) return BAD_ROW;
  }
  if (fgetc(f)!=EOF) return TRAILING;
  if (ferror(f)) return IO_ERROR;
  *out=table;
  return LOAD_OK;
}
const char *load_name(LoadStatus status) {
  const char *names[]={"ok","short header","bad header","short row","bad row","duplicate row","trailing byte","I/O error"};
  return names[status];
}
```

**Predict before running:** What independent evidence is needed beyond a successful round-trip count?

Output:

```text
release fixture rows=2 bytes=88 equal=1 exact=1
```

Ada90 and Grace80 occupy two 40-byte records after the eight-byte header. The exact independent byte array and logical Row expectations are checked separately from the encoder/decoder. The pass line reports 88 verified bytes, two rows and equality. The temporary stream is closed, so this fixture does not retain a named file.

**Watch for:** A browser demonstration must disclose whether its database state survives reload; inline lesson files reset for each run. The command workspace saves its own files in this browser; Browser Linux requires an exported backup before closing.

**Check:** What belongs with an exportable database release?

1. Format documentation, validation tests, and execution limits
2. Only a screenshot of successful output

<details><summary>Answer</summary>

Format documentation, validation tests, and execution limits. A recipient needs to reproduce and safely interpret the artifact.

</details>

**Try:** Edit the example in Browser Linux.  Open native/examples/ship-7/main.c in Browser Linux. Predict the three-row file length 128 and fields for ID3 Ken70. Immediately after the two checked source inserts, add if(insert_row(&source,(Row){3,"Ken",70})!=OK)return 1;, update the independent expected table with {3,"Ken",70} and count=3, and use expected_bytes[128], header [6]=3, and new independent byte entries [88]=3,[92]=0x4b,[93]=0x65,[94]=0x6e,[124]=70. Run edited source in Linux. Expect release fixture rows=3 bytes=128 equal=1 exact=1.

**Extend the example:** Restore. In a fresh workspace follow native/chapters/ship/RELEASE-CHECKLIST.md: run make example EXAMPLE=persistence-5 KEEP_FILES=1 only when people.tdb is safe to replace, verify .build/files/persistence-5/people.tdb with python3 tools/check_release_fixture.py and download/retain a separate copy. Record actual revision, compiler/flags, commands and unsupported/untested conditions.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/ship-7/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-7 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 30.8 Optional workshop: Repair a broken TinyDB with GDB

Investigate two logical defects in an isolated TinyDB CLI repair workshop: an update changes the wrong row and a deletion loses an unrelated row. Inspect the mutation with GDB, then verify reopened data. The optional repair fixture is separate from the learner application; keep your verified working archive before experimenting.

An application may exit successfully while violating row identity. The isolated workshop seeds a fresh three-row fixture for each launch, not a database you want to keep. Reproduce failures, state expected retained rows, inspect selection and mutation, repair the student copy and check complete reopened logical rows. The small correct UPDATE example here is separate from that deliberately faulty CLI. Complete the earlier optional GDB lessons first or skip the workshop.

## Optional repair workshop: a broken TinyDB (optional)

Run in the Browser Linux terminal with GDB; the browser CLI does not provide GDB. Starter checks initially fail on purpose. Guide and editable source: `native/debugging/tinydb`.

```sh
make debug-lab LAB=tinydb
```

### Reproduce the contracts

The fresh seed contains IDs 1,2,3: Ada90, Grace80, Linus70. Updating ID2 must preserve the other rows, and deleting one row must preserve the other two. Run the reproduction and then the four starter checks; all four intentionally fail. Record observed and expected row fields before repairing.

```text
make debug-lab LAB=tinydb
make debug-check LAB=tinydb
```

### Trace the UPDATE write

The guided launcher stops in execute. At (gdb), use list execute to locate the current UPDATE score-assignment line; break native/debugging/tinydb/main.c:LINE (replace LINE with the actual number) and continue. Before writing, print statement.id, at and candidate.rows[at].id; compare requested and selected IDs. Choose an unchanged neighbor from the contract and inspect its score, set can-use-hw-watchpoints 0, then watch that field and continue. Record observations before opening the hint. GDB_STATIC=1 is the Browser Linux launcher mode; native Linux can use the default build.

```text
make debug-gdb LAB=tinydb GDB_STATIC=1
```

### Trace the DELETE count

Quit the UPDATE session. Launch the fresh DELETE case below. Use list execute to locate the statement that changes candidate.count; break at that actual line and continue. Inspect candidate.rows[0]@3, candidate.count and table->count. Set a software watchpoint with set can-use-hw-watchpoints 0 and watch candidate.count; continue. Compare before/after count with the expected two surviving rows. A row may still be copied in memory but omitted by an incorrect serialized count.

```text
make debug-gdb LAB=tinydb CASE=delete GDB_STATIC=1
```

### Rebuild and reopen

Quit GDB. Edit the isolated student source native/debugging/tinydb/main.c in Browser Linux’s source editor (Apply edited source), then run the command below to rebuild and verify all four reopened-file checks. Retain both fixes and specify another full expected table independently. The separate reference is a hint, not evidence that your student source passes.

```text
make debug-check LAB=tinydb
```

<details><summary>Hint and separate reference</summary>

The correct slot returned by lookup must also select the destination of an update. Each successful deletion reduces the logical count by exactly one. After trying, inspect the separate .reference/main.c or run make debug-check LAB=tinydb REFERENCE=1.

</details>

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>

typedef struct { unsigned id, score; } Row;

bool update_score(Row *rows, size_t count, unsigned id, unsigned score) {
    for (size_t i = 0; i < count; ++i) {
        if (rows[i].id == id) {
            rows[i].score = score;
            return true;
        }
    }
    return false;
}

int main(void) {
    Row rows[] = {{1, 90}, {2, 80}, {3, 70}};
    if (!update_score(rows, 3, 2, 99)) return 1;
    for (size_t i = 0; i < 3; ++i)
        printf("id=%u score=%u\n", rows[i].id, rows[i].score);
    return 0;
}
```

Output:

```text
id=1 score=90
id=2 score=99
id=3 score=70
```

The correct illustrative update finds ID2, changes only its score to99 and preserves ID1 score90 and ID3 score70. It does not persist a file or test the faulty CLI. The isolated repair checks reopen saved files after the update and three deletion cases.

**Watch for:** Do not fix the shared browser CLI to complete this exercise: edit native/debugging/tinydb/main.c. A successful exit and sanitizer-clean execution cannot establish row identity or preservation. Debug only the isolated fixtures, and check persisted results as well as live memory.

**Check:** Why does the regression reopen the database after the mutation?

1. The in-memory table alone cannot establish that the saved rows are correct
2. Reopening proves that the program is safe under every crash

<details><summary>Answer</summary>

The in-memory table alone cannot establish that the saved rows are correct. Reopening checks the persistence boundary for this completed operation. It does not prove crash durability, transaction isolation, or correctness for every input.

</details>

**Try:** Edit the example in Browser Linux.  Open the isolated native/debugging/tinydb/main.c workshop in Browser Linux. Follow the UPDATE and DELETE investigations separately, repair that student source, then run make debug-check LAB=tinydb from the course root. Confirm the four independent reopened-row regressions pass. The separate terminal example here is the correct in-memory UPDATE demonstration, not the faulty CLI.

**Extend the example:** Follow the concrete extension instructions in native/debugging/tinydb/README.md: retain all four original tests in tools/debug_lab.py, add independently expected mutation status and complete reopened rows for a missing ID or duplicate, or seed a separate one-row fixture and test sole-row deletion. Keep all fixtures isolated.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: debugging a program (included in the explanation above) — Look up breakpoints, stepping, backtraces, and watchpoints in the native debugger.
- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.

**Optional further reading (internet required):**

- [GDB manual: debugging a program](https://sourceware.org/gdb/current/onlinedocs/gdb.html/)
- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)

Native source: `native/examples/ship-8/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-8 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Package and verify the bounded flat-file release checkpoint; list unsupported integration features.

1. Choose Open Browser Linux below, run make check-examples PART=6, and read the included checklist in the terminal with cat native/chapters/ship/RELEASE-CHECKLIST.md. This checkpoint is the flat TDB1 export program and independent artifact validator, not an automatically assembled database.
2. From a fresh safe workspace run make example EXAMPLE=persistence-5 KEEP_FILES=1 and python3 tools/check_release_fixture.py .build/files/persistence-5/people.tdb. Verify the 88-byte artifact and actual original two rows before exporting a separate copy. The run can replace that named demonstration file; protect any needed existing data.
3. Fill in the checklist with source revision or bundle ID, actual compiler/flags, build and native tests, supported features, format/limits and untested failure conditions. Import the artifact in a fresh session with the supported single-file export program; check complete logical rows.

### Check your work

- Rebuild from the source package, confirm independent byte and full-row checks, and keep the released artifact separate from learner-edited data.
- Record observed logical search counts, not unmeasured performance or durability guarantees. List unsupported SQL, index/recovery/concurrency integration explicitly.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=6
```

Chapter workspace command: `make chapter CHAPTER=ship`.

Generated from dist/part6.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/ship
