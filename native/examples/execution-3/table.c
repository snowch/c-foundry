#include "table.h"
#include <string.h>
#include <inttypes.h>
#include <stdio.h>

int find_row(const Table *t, uint32_t id) {
  for (size_t i = 0; i < t->count; ++i)
    if (t->rows[i].id == id)
      return (int)i;
  return -1;
}
Status insert_row(Table *t, Row row) {
  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)
    return INVALID;
  if (find_row(t, row.id) >= 0)
    return DUPLICATE;
  if (t->count == TABLE_CAP)
    return FULL;
  t->rows[t->count++] = row;
  return OK;
}

void display(const Table *t) {
  for (size_t i=0; i<t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id,t->rows[i].name,t->rows[i].score);
}
