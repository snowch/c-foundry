#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "table.h"

int by_score(const void *pa, const void *pb) {
  const Row *a = pa, *b = pb;
  if (a->score != b->score)
    return (a->score > b->score) - (a->score < b->score);
  return (a->id > b->id) - (a->id < b->id);
}

int main(void) {
  Table t = {.count = 0};
  if (insert_row(&t, (Row){3, "Ken", 90}) != OK) return 1;
  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;
  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;
  size_t limit = 2;
  Row result[TABLE_CAP];
  memcpy(result, t.rows, t.count * sizeof result[0]);
  qsort(result, t.count, sizeof result[0], by_score);
  puts("result:");
  for (size_t i = 0; i < limit && i < t.count; ++i)
    printf("%s %" PRIu32 "\n", result[i].name, result[i].score);
  puts("stored:");
  display(&t);
  return 0;
}
