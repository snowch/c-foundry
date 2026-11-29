#include <stdbool.h>
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "table.h"

bool passes(Row row, uint32_t threshold) {
  return row.score >= threshold;
}
int main(void) {
  Table t = {.count = 0};
  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;
  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;
  if (insert_row(&t, (Row){3, "Ken", 90}) != OK) return 1;
  uint32_t threshold = 90;
  size_t examined = 0, matched = 0;
  for (size_t i=0; i<t.count; ++i) {
    ++examined;
    if (passes(t.rows[i], threshold)) {
      ++matched;
      puts(t.rows[i].name);
    }
  }
  printf("examined=%zu matched=%zu\n", examined, matched);
  return 0;
}
