# A small SQL grammar

Complete Linux example, ready to edit and run in the browser terminal.

## 23.3 A small SQL grammar

A grammar defines the complete legal token sequence. This parser accepts two statement shapes, and a valid prefix alone is not enough.

Also editable and runnable inline in the browser course. The same named files compile together inline or with native GCC in Browser Linux. If you saved an earlier single-file draft, it still runs on its own; Reset loads the new tabs and Undo replacement restores your earlier draft.

INSERT requires INSERT INTO people VALUES ( number , string , number ) ; then END. SELECT requires SELECT * FROM people, optionally WHERE id = number, then ; and END. Uppercase keywords and lowercase names are matched exactly. The lexer skips trailing space, tab, LF and CR before END. Numeric tokens are unsigned; signs, expressions and multiple statements are not supported. parse builds a local Statement and assigns *out only after the whole grammar succeeds; rejection preserves the caller’s fields. Syntax does not check schema or table state. The example starts in main.c. Open parser.c for the grammar and parser.h for the representation; lexer.c holds the earlier token reader.

### Both SELECT branches must reach the end

Where may the optional WHERE clause appear?

For the SELECT grammar in this lesson, begin with SELECT * FROM people. Either follow it directly with a semicolon, or add WHERE id = a number and then a semicolon. Both branches must then reach end of input. The keywords and table name are case-sensitive. INSERT follows its own grammar and is not drawn here.

This shows only the supported SELECT subset, not general SQL. Both paths require a semicolon and complete input consumption.

### main.c

```c
#include <inttypes.h>
#include <stdio.h>
#include <string.h>
#include "parser.h"

int main(void) {
  Statement s = {0};
  bool good = parse("INSERT INTO people VALUES (1, 'Ada', 90);", &s);
  bool second = parse("SELECT * FROM people", &s);
  bool trailing = parse("SELECT * FROM people; garbage", &s);
  printf("valid=%d second_rejected=%d trailing=%d\n", good, !second, !trailing);
  printf("retained_insert=%d id=%" PRIu32 " name=%s score=%" PRIu32 "\n",
         s.kind == INSERT_STMT, s.row.id, s.row.name, s.row.score);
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

**Predict before running:** Which input changes the caller-owned statement?

Output:

```text
valid=1 second_rejected=1 trailing=1
retained_insert=1 id=1 name=Ada score=90
```

The INSERT matches every required token. The second statement lacks its semicolon; the third has a word following its semicolon. Both reject, so the stored INSERT remains unchanged. The calls are separate statements; their execution order is explicit.

**Watch for:** Accepting a valid prefix while ignoring trailing tokens can hide malformed or unintended commands.

**Check:** After the required semicolon, what may remain?

1. Only whitespace skipped by the lexer, then end of input
2. Arbitrary additional tokens

<details><summary>Answer</summary>

Only whitespace skipped by the lexer, then end of input. The parser requires the next token to be END.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/parsing/3). Add a semicolon to the second SELECT string only. Predict all Boolean fields and the retained statement fields. The second parse now succeeds and overwrites s; the third still rejects. Explain why second_rejected=0 means acceptance.

**Extend the example:** Restore the starter. Add space and a tab after the accepted INSERT semicolon, then a trailing word in a separate run. Verify full consumption and, for rejection, compare all logical fields of a sentinel Statement rather than comparing padding bytes.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

**Use the documentation (optional):** The lesson implements INSERT and SELECT with an optional WHERE id filter. Does that grammar also accept JOIN, GROUP BY, or UNION? Find the supported statement forms before answering.

<details><summary>Compare your answer</summary>

No. This parser’s implemented grammar does not include JOIN, GROUP BY, or UNION. Recognizing a few keywords does not add their complete syntax, validation, or execution rules. Each extension needs its own implementation and tests.

</details>

Native source: `native/examples/parsing-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=parsing-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

