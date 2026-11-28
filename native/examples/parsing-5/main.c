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
