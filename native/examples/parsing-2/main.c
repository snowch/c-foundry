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
