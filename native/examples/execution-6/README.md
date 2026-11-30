# Separating parsing, validation, and execution

Complete Linux example, ready to edit and run in the browser terminal.

## 24.6 Separating parsing, validation, and execution

Turn complete SQL into a typed Statement, validate its schema, then execute a table operation. Keep result collection separate from formatting.

Also editable and runnable inline in the browser course. Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft.

query calls parse then execute; execute validates its public typed input even if it came from somewhere other than parse. Invalid or unknown statement kinds are rejected. INSERT uses insert_row, which reports duplicate and full table separately. SELECT scans live rows and copies matches into a bounded Result; result publication takes place only on success. No mutation occurs for SELECT. Parsing, schema and execution errors retain the earlier stage, and rejection preserves both table and result. ORDER BY and LIMIT are standalone workshop helper operations, not yet recognized by the SQL grammar. Logical success does not guarantee delivery of printf output. Inspect executor.c for the new operator; parser.c, lexer.c and table.c are the previously studied components. The typed input Table and output Result obey their bounded count contracts; order_limit sorts a valid Result without changing the original table. The separate machine filter is not a new parser or SQL operator implementation. Keep grammar validation, bounded result collection and publication unchanged; optimize only a defined operator after verifying equivalent results.

### A query passes through distinct responsibilities

Parsing syntax is different from validating and executing it.

A SQL source string is tokenized and parsed into a statement representation. Validation checks supported operations and schema rules. Planning chooses a strategy such as a scan or index lookup. Execution performs that strategy and produces rows or an error. These boxes name responsibilities; small implementations can combine some stages.

A conceptual pipeline, not evidence that every SQL feature or optimizer transformation is implemented.

### main.c

```c
#include <inttypes.h>
#include <stdio.h>
#include "executor.h"

int main(void) {
  Table t = {.count = 0};
  Result result = {.count = 0};
  const char *sql[] = {"INSERT INTO people VALUES (1, 'Ada', 90);",
                       "SELECT * FROM people WHERE id = 1;"};
  for (size_t i = 0; i < sizeof sql / sizeof *sql; ++i) {
    Error error = query(&t, sql[i], &result);
    if (error.stage != ACCEPTED) {
      printf("%s", stage_name(error.stage));
      if (error.stage == LEXICAL || error.stage == GRAMMAR) printf(" offset=%zu", error.offset);
      printf(" expected=%s\n", error.expected);
      continue;
    }
    for (size_t j=0; j<result.count; ++j)
      printf("%" PRIu32 " | %s | %" PRIu32 "\n", result.rows[j].id,
             result.rows[j].name, result.rows[j].score);
    printf("matched=%zu\n", result.count);
  }
  printf("rows=%zu\n", t.count);
  return 0;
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

**Predict before running:** How many result rows does each command produce, and how many rows stay in storage?

Output:

```text
matched=0
1 | Ada | 90
matched=1
rows=1
```

The INSERT appends Ada and returns an empty result (matched=0). The SELECT with id=1 returns a copied Row and matched=1. rows=1 is the stored table’s count. The result can be inspected without interpreting printed output. A missing key produces matched=0 without removing the stored row.

**Actual pipeline for the starter**

| Command | After parse/validate | Execution effect | Result rows |
| --- | --- | --- | --- |
| INSERT | Typed Row | Append Ada | 0 |
| SELECT WHERE id=1 | Predicate flag and key | Read copied Ada | 1 |

**Watch for:** Do not describe ORDER BY or SUM as accepted SQL until their grammar, validation, and executor paths are implemented together.

**Check:** Which stage is allowed to mutate the table?

1. Tokenization as soon as INSERT is seen
2. Execution after successful parsing and validation

<details><summary>Answer</summary>

Execution after successful parsing and validation. Malformed or invalid statements must leave stored state untouched.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/execution/6). If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Change only the SELECT key from 1 to 2. Predict both matched counts and rows, then run. The valid SELECT returns no rows; storage still contains Ada.

**Extend the example:** Restore the starter. Insert an additional string immediately after the successful INSERT: "INSERT INTO people VALUES (1, 'Other', 9);", (the trailing comma separates array elements). Run and observe execution expected=new key, followed by the original Ada row and rows=1. Repeat independently with ID zero and an incomplete INSERT; observe schema and grammar instead. Compare all logical fields in the contract workshop.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)

Native source: `native/examples/execution-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=execution-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

