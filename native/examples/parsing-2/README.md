# Whitespace, quoted strings, and malformed input

Complete Linux example, ready to edit and run in the browser terminal.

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

