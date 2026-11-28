# Chapter 23: Tokenizing and parsing commands

Part 5: Build TinyDB. Teaching baseline: C17.

Turn a NUL-terminated SQL string into tokens, check whether they form one supported statement, then store its meaning in a C struct. This byte-oriented, ASCII-compatible, case-sensitive teaching subset supports INSERT INTO people VALUES and SELECT * FROM people with an optional WHERE id equality. It is not a general SQL implementation. Keep syntax checking, schema validation and table changes separate.

## Outcomes

- Tokenize bounded words, unsigned numbers, quoted byte strings and punctuation.
- Construct a typed statement only after complete syntax validation.
- Distinguish lexical, grammar, schema and table-operation errors; preserve state on rejection.

## 23.1 Tokens, keywords, identifiers, and literals

A lexer groups source characters into tokens: words, numbers, quoted strings or punctuation. It does not execute a query.

Also editable and runnable inline in the browser course. The same named files compile together inline or with native GCC in Browser Linux. If you saved an earlier single-file draft, it still runs on its own; Reset loads the new tabs and Undo replacement restores your earlier draft.

next advances l->p through a valid NUL-terminated input. It skips spaces, tabs, LF and CR outside tokens. A word starts with an ASCII letter or underscore, then may contain letters, digits and underscores; at most 31 bytes fit before the terminator. Decimal digits become uint32_t values, with a checked multiplication and addition. The lexer returns WORD for both keywords and names; the parser decides which words are allowed. Quoted strings and ; ( ) , * = have their own kinds. BAD means invalid or oversized input: stop rather than attempting recovery. The cursor may be inside the bad token. Quoted payload bytes are not validated as Unicode. The cursor and token rules are in lexer.c; lexer.h exposes the types and function declarations. Use main.c for the experiments.

### main.c

```c
#include <inttypes.h>
#include <stdio.h>
#include <string.h>
#include "lexer.h"

int main(void) {
  const char *sql = "SELECT * FROM people;";
  Lexer l = {.p = sql};
  unsigned words = 0, numbers = 0, strings = 0, punctuation = 0;
  for (;;) {
    Token t = next(&l);
    printf("[%zu,%zu) %s", (size_t)(l.start - sql),
           (size_t)(l.p - sql), token_name(t));
    if (t == WORD || t == STRING) printf("(%s)", l.text);
    if (t == NUMBER) printf("(%" PRIu32 ")", l.number);
    puts("");
    if (t == END || t == BAD) break;
    if (t == WORD) ++words;
    else if (t == NUMBER) ++numbers;
    else if (t == STRING) ++strings;
    else ++punctuation;
  }
  printf("words=%u numbers=%u strings=%u punctuation=%u\n",
         words, numbers, strings, punctuation);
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

**Predict before running:** Predict the numbers of words, numbers, strings and punctuation in the original starter.

Output:

```text
[0,6) WORD(SELECT)
[7,8) STAR
[9,13) WORD(FROM)
[14,20) WORD(people)
[20,21) SEMI
[21,21) END
words=3 numbers=0 strings=0 punctuation=2
```

The output shows each half-open byte span (start included, end excluded), token kind and value where meaningful. END consumes no byte and is not counted. Three words and two punctuation tokens were read; no table was accessed. For BAD, the displayed span is only the consumed prefix, not necessarily the entire invalid token.

**Watch for:** Treating a keyword-looking substring inside a quoted string as syntax corrupts valid data.

**Check:** Does tokenization insert a row?

1. No
2. Yes

<details><summary>Answer</summary>

No. Lexing identifies categories and values; execution is a later stage.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/parsing/1). Change sql to SELECT * FROM people WHERE id = 7;. Predict the token kinds and values and the four counts before running. Identify NUMBER(7) and EQUAL. The new counts are five words, one number, zero strings and three punctuation tokens.

**Extend the example:** Restore the starter, then try a 31-byte word and a 32-byte word, 4294967295 and 4294967296, and an unsupported punctuation mark in separate runs. Check the kind and consumed span; do not interpret the text or number field after BAD.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

Native source: `native/examples/parsing-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=parsing-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 23.2 Whitespace, quoted strings, and malformed input

Single quotes enclose a string token. Two consecutive quotes inside the string represent one quote character in the decoded value; spaces inside the quotes belong to that value.

Also editable and runnable inline in the browser course. The same named files compile together inline or with native GCC in Browser Linux. If you saved an earlier single-file draft, it still runs on its own; Reset loads the new tabs and Undo replacement restores your earlier draft.

next copies decoded bytes into its 32-byte text buffer after the opening quote. A single closing quote finishes the token; two consecutive quotes copy one quote and advance past both. A terminator before a closing quote returns BAD. Each decoded byte must leave room for the final zero, so at most 31 decoded bytes fit. Space, tab, LF and CR outside tokens are skipped; inside quotes nonzero bytes are preserved except for doubled quotes. The lexer is byte-oriented, not a Unicode validator. The input must already be a valid NUL-terminated string. The cursor and token rules are in lexer.c; lexer.h exposes the types and function declarations. Use main.c for the experiments.

### main.c

```c
#include <inttypes.h>
#include <stdio.h>
#include <string.h>
#include "lexer.h"

int main(void) {
  Lexer l = {.p = "  'Ada Lovelace'  'O''Brien'"};
  for (;;) {
    Token t = next(&l);
    if (t == END) break;
    if (t != STRING) { puts(token_name(t)); break; }
    printf("string=[%s] bytes=%zu\n", l.text, strlen(l.text));
  }
  Lexer bad = {.p = "'unfinished"};
  printf("unterminated=%d\n", next(&bad) == BAD);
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

**Predict before running:** Predict how many decoded bytes the doubled quote contributes to the second string.

Output:

```text
string=[Ada Lovelace] bytes=12
string=[O'Brien] bytes=7
unterminated=1
```

The first string retains its space. The second has eight encoded payload bytes, but only seven decoded bytes because the doubled quote becomes one. next returns BAD for the separate unfinished token.

**Watch for:** A fixed-size token buffer needs a decoded-length check before every write, including escaped data.

**Check:** Inside the SQL string 'O''Brien', is the doubled quote a token boundary?

1. Yes, it ends the statement
2. No, it represents one quote character

<details><summary>Answer</summary>

No, it represents one quote character. The lexer’s string state handles doubled quotes before looking for token boundaries.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/parsing/2). Replace 'Ada Lovelace' with '' in l's initializer, leaving the other fixtures unchanged. Predict the bracketed value and length, then run. string=[] bytes=0 is a valid empty token, distinct from BAD.

**Extend the example:** Restore the starter. Try 31 and 32 decoded bytes, a string with 30 letters followed by an encoded quote, and a string with no closing quote. Count decoded bytes rather than source characters. An empty string can be a valid token even if a subsequent schema rejects it.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

Native source: `native/examples/parsing-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=parsing-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## 23.5 Clear syntax and validation errors

A grammatically valid statement can violate the schema. Report which stage fails before changing a table.

Also editable and runnable inline in the browser course. The same named files compile together inline or with native GCC in Browser Linux. If you saved an earlier single-file draft, it still runs on its own; Reset loads the new tabs and Undo replacement restores your earlier draft.

For syntax, take reads the next token and match compares its kind and, for a word, spelling. Errors distinguish BAD (lexical) from a grammar mismatch, store the unexpected token’s zero-based byte offset in the original valid NUL-terminated source, and name the expected token or word. The parser commits the new Statement only after END. validate then rejects unknown kinds and INSERT rows with a zero ID or an empty or unterminated name. SELECT accepts key zero. Schema and execution diagnostics identify the rule, not a source position. Duplicate IDs and capacity are checked by the table operation after validation. The example starts in main.c. Open parser.c for the grammar and parser.h for the representation; lexer.c holds the earlier token reader. table.c contains the established insertion contract.

### main.c

```c
#include <inttypes.h>
#include <stdio.h>
#include <string.h>
#include "parser.h"

void report(const Error *error) {
  printf("%s", stage_name(error->stage));
  if (error->stage == LEXICAL || error->stage == GRAMMAR)
    printf(" offset=%zu", error->offset);
  if (error->stage != ACCEPTED) printf(" expected=%s", error->expected);
  puts("");
}
int main(void) {
  Table t = {.count = 0};
  Error e = check_or_insert(&t, "INSERT INTO people VALUES (2, 'Grace', 80);");
  report(&e);
  e = check_or_insert(&t, "INSERT INTO people VALUES (0, 'Ada', 90);");
  report(&e);
  e = check_or_insert(&t, "INSERT INTO people VALUES (1, 'Ada', 90;");
  report(&e);
  printf("rows=%zu first=%" PRIu32 " | %s | %" PRIu32 "\n",
         t.count, t.rows[0].id, t.rows[0].name, t.rows[0].score);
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

Output:

```text
accepted
schema expected=valid kind, positive inserted ID and terminated nonempty name
grammar offset=39 expected=RP
rows=1 first=2 | Grace | 80
```

The first command inserts Grace. The zero-ID statement parses but fails schema validation, while the missing right parenthesis fails at the semicolon (byte offset 39). Neither rejected command changes the existing row. This demonstration reports accepted SELECT without running its scan; actual query execution is the next chapter.

**Where the original commands stop**

| Input | Last stage | Effect |
| --- | --- | --- |
| Grace, ID 2 | Accepted INSERT | Append Grace |
| Ada, ID 0 | Schema | No table change |
| Missing ) | Grammar (offset 39, RP) | No table change |

**Watch for:** Do not partially insert a row while still parsing later fields; a later syntax failure must leave the table unchanged.

**Check:** Under the people schema’s positive-ID rule, which stage should reject ID zero?

1. Schema validation
2. Character tokenization

<details><summary>Answer</summary>

Schema validation. Zero is a valid numeric token but an invalid key under this schema.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/parsing/5). Change only the second INSERT ID from 0 to 1, leaving the Grace starter and malformed third string unchanged. Predict the stages and row count, then run. The second insert now succeeds; the third still reports a grammar error. The original first row remains Grace.

**Extend the example:** Restore the starter. Try an empty quoted name, an oversized number and a duplicate key in separate runs. Observe schema, lexical and execution errors (duplicate expects a new key), respectively; verify count and all logical fields of the original row remain unchanged.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

Native source: `native/examples/parsing-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=parsing-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Test structured diagnostics and unchanged state for rejected statements.

1. Use the completed Error stage, byte offset and expected-token interface in parsing-5. Extend main to check actual error fields rather than only printed strings.
2. Check a missing semicolon, trailing token, unterminated string, oversized unsigned number, ID zero, empty name and duplicate ID. Initialize a sentinel Statement before rejected syntax and a populated table before rejected operations.
3. For a valid INSERT and SELECT, compare the typed fields to independent expected values. Check filtered SELECT with key zero; do not execute a SELECT scan yet.

### Check your work

- Compare lexical and grammar offsets to the beginning of the unexpected token; schema and operation errors have no source offset.
- Compare each logical Statement or Row field and count after rejection; do not compare struct padding.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=parsing-5
```

Chapter workspace command: `make chapter CHAPTER=parsing`.

Generated from dist/part5.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/parsing
