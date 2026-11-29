#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "table.h"

int main(void) {
  Table t = {.count = 0};
  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;
  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;
  if (insert_row(&t, (Row){3, "Ken", 90}) != OK) return 1;
  size_t examined = 0, emitted = 0;
  for (size_t i = 0; i < t.count; ++i) {
    ++examined;
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t.rows[i].id, t.rows[i].name, t.rows[i].score);
    ++emitted;
  }
  printf("examined=%zu emitted=%zu\n", examined, emitted);
  return 0;
}
