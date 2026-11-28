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
