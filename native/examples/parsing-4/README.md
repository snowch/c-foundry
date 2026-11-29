# Building a statement representation

Complete Linux example, ready to edit and run in the browser terminal.

## 23.4 Building a statement representation

After checking syntax, copy the meaning into typed fields that outlive the local lexer.

Also editable and runnable inline in the browser course. The same named files compile together inline or with native GCC in Browser Linux. If you saved an earlier single-file draft, it still runs on its own; Reset loads the new tabs and Undo replacement restores your earlier draft.

Statement has a kind and fields for both statement shapes; it is not a union. INSERT uses row.id, row.name and row.score. Copy the decoded name because l.text is reused for later tokens and has automatic lifetime ending when parse returns. SELECT uses filtered and, only if filtered is true, key. The parser zero-initializes unused fields. A filtered SELECT with key zero is syntactically valid; the positive-key rule applies to inserted rows. The example starts in main.c. Open parser.c for the grammar and parser.h for the representation; lexer.c holds the earlier token reader.

### A query passes through distinct responsibilities

Parsing syntax is different from validating and executing it.

A SQL source string is tokenized and parsed into a statement representation. Validation checks supported operations and schema rules. Planning chooses a strategy such as a scan or index lookup. Execution performs that strategy and produces rows or an error. These boxes name responsibilities; small implementations can combine some stages.

A conceptual pipeline, not evidence that every SQL feature or optimizer transformation is implemented.

### main.c

```c
#include <inttypes.h>
#include <stdio.h>
#include <string.h>
#include "parser.h"

int main(void) {
  Statement s = {0};
  if (!parse("SELECT * FROM people WHERE id = 7;", &s)) return 1;
  printf("select=%d filtered=%d id=%" PRIu32 "\n",
         s.kind == SELECT_STMT, s.filtered, s.key);
  Statement insertion = {0};
  if (!parse("INSERT INTO people VALUES (1, 'Ada', 90);", &insertion)) return 1;
  printf("insert=%d id=%" PRIu32 " name=%s score=%" PRIu32 "\n",
         insertion.kind == INSERT_STMT, insertion.row.id,
         insertion.row.name, insertion.row.score);
  return 0;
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
typedef struct {
  uint32_t id;
  char name[32];
  uint32_t score;
} Row;
typedef enum { INSERT_STMT, SELECT_STMT } Kind;
typedef struct {
  Kind kind;
  Row row;
  bool filtered;
  uint32_t key;
} Statement;
bool parse(const char *sql, Statement *out);

#endif
```

### parser.c

```c
#include "parser.h"
#include "lexer.h"
#include <string.h>

bool keyword(Lexer *l, const char *word) {
  return next(l) == WORD && strcmp(l->text, word) == 0;
}
bool parse(const char *sql, Statement *out) {
  Lexer l = {.p = sql};
  Statement s = {0};
  if (next(&l) != WORD)
    return false;
  if (strcmp(l.text, "INSERT") == 0) {
    s.kind = INSERT_STMT;
    if (!keyword(&l, "INTO") || !keyword(&l, "people") ||
        !keyword(&l, "VALUES") || next(&l) != LP || next(&l) != NUMBER)
      return false;
    s.row.id = l.number;
    if (next(&l) != COMMA || next(&l) != STRING)
      return false;
    memcpy(s.row.name, l.text, strlen(l.text) + 1);
    if (next(&l) != COMMA || next(&l) != NUMBER)
      return false;
    s.row.score = l.number;
    if (next(&l) != RP || next(&l) != SEMI || next(&l) != END)
      return false;
  } else if (strcmp(l.text, "SELECT") == 0) {
    s.kind = SELECT_STMT;
    if (next(&l) != STAR || !keyword(&l, "FROM") || !keyword(&l, "people"))
      return false;
    Token t = next(&l);
    if (t == WORD && strcmp(l.text, "WHERE") == 0) {
      if (!keyword(&l, "id") || next(&l) != EQUAL || next(&l) != NUMBER)
        return false;
      s.filtered = true;
      s.key = l.number;
      t = next(&l);
    }
    if (t != SEMI || next(&l) != END)
      return false;
  } else
    return false;
  *out = s;
  return true;
}

```

Output:

```text
select=1 filtered=1 id=7
insert=1 id=1 name=Ada score=90
```

The first statement stores the SELECT tag, a true predicate flag and key 7. The second stores the INSERT tag and a copied Row, including Ada after all subsequent token reads and after the local lexer has ceased to exist. Neither statement executes a query.

**Which fields carry meaning?**

| Statement kind | Meaningful values | Unused fields |
| --- | --- | --- |
| INSERT | row.id, row.name, row.score | filtered, key |
| SELECT without WHERE | filtered=false | row, key |
| SELECT with WHERE | filtered=true, key | row |

**Watch for:** A pointer into l.text would refer to a reused token buffer that ceases to exist when parse returns. Copy the needed bytes into the caller-owned Statement.

**Check:** Why must the statement copy a string value out of the lexer’s reusable token buffer?

1. String literals always need malloc
2. The lexer’s token buffer is reused

<details><summary>Answer</summary>

The lexer’s token buffer is reused. The token buffer is reused and its lifetime ends when parse returns; the caller needs stable bytes.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/parsing/4). Change id = 7 to id = 3 in the SELECT. Predict and run. Next remove the WHERE clause, keeping the semicolon. Explain why filtered=0 matters more than the unused key’s displayed zero.

**Extend the example:** Restore the starter and use WHERE id = 0. Observe that filtered remains true. Change the INSERT name to a decoded doubled-quote string and observe the copied name after parsing.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

Native source: `native/examples/parsing-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=parsing-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

