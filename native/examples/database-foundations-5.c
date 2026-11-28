#include <inttypes.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

enum { TABLE_CAP = 8 };
typedef struct {
  uint32_t id;
  char name[32];
  uint32_t score;
} Row;
typedef struct {
  Row rows[TABLE_CAP];
  size_t count;
} Table;
typedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;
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
int main(void) {
  Table t = {.count = 0};
  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) {
    puts("FAIL first insert");
    return 1;
  }
  if (insert_row(&t, (Row){1, "Other", 0}) != DUPLICATE) {
    puts("FAIL duplicate status");
    return 1;
  }
  int i = find_row(&t, 1);
  if (t.count != 1 || i < 0 || (size_t)i >= t.count || t.rows[i].id != 1 ||
      strcmp(t.rows[i].name, "Ada") != 0 || t.rows[i].score != 90) {
    puts("FAIL retained row");
    return 1;
  }
  puts("acceptance: insert duplicate preserve passed");
  return 0;
}
