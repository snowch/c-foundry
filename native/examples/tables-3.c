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
int same_rows(const Table *a, const Table *b) {
  if (a->count != b->count || a->count > TABLE_CAP) return 0;
  for (size_t i = 0; i < a->count; ++i) {
    const Row *x = &a->rows[i], *y = &b->rows[i];
    if (x->id != y->id || x->score != y->score ||
        !memchr(x->name, 0, sizeof x->name) || !memchr(y->name, 0, sizeof y->name) ||
        strcmp(x->name, y->name) != 0)
      return 0;
  }
  return 1;
}

int main(void) {
  Table t = {.count = 0};
  for (uint32_t i = 1; i <= TABLE_CAP; ++i)
    if (insert_row(&t, (Row){i, "row", i}) != OK) return 1;
  Table before = t;
  Status duplicate = insert_row(&t, (Row){1, "other", 0});
  int kept = same_rows(&t, &before);
  before = t;
  Status extra = insert_row(&t, (Row){99, "extra", 0});
  if (extra != OK) kept &= same_rows(&t, &before);
  printf("duplicate=%d full=%d extra_ok=%d count=%zu extra_present=%d reject_preserved=%d\n",
         duplicate == DUPLICATE, extra == FULL, extra == OK, t.count, find_row(&t, 99) >= 0, kept);
  return 0;
}
