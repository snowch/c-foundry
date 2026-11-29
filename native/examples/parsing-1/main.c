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
