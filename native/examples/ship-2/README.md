# Property tests and fuzzing the parser

Complete Linux example, ready to edit and run in the browser terminal.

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

