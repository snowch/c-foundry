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
  uint64_t sum = 0;
  for (size_t i=0; i<t.count; ++i) sum += t.rows[i].score;
  double average = t.count ? (double)sum / (double)t.count : 0.0;
  printf("count=%zu sum=%" PRIu64 " average=%.2f\n", t.count, sum, average);
  return 0;
}
