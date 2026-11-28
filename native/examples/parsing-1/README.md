# Tokens, keywords, identifiers, and literals

Complete Linux example, ready to edit and run in the browser terminal.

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

