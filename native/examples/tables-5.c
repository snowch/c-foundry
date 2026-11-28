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
Status update_score(Table *t, uint32_t id, uint32_t score) {
  int i = find_row(t, id);
  if (i < 0)
    return MISSING;
  t->rows[i].score = score;
  return OK;
}
Status delete_row(Table *t, uint32_t id) {
  int i = find_row(t, id);
  if (i < 0)
    return MISSING;
  for (size_t j = (size_t)i + 1; j < t->count; ++j)
    t->rows[j - 1] = t->rows[j];
  --t->count;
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

void display(const Table *t) {
  for (size_t i = 0; i < t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id, t->rows[i].name, t->rows[i].score);
}

int main(void) {
  Table t = {.count = 0};
  if (insert_row(&t, (Row){1, "Ada", 90}) != OK ||
      insert_row(&t, (Row){2, "Grace", 80}) != OK) {
    puts("FAIL insertion");
    return 1;
  }
  Table before = {.rows = {{1, "Ada", 90}, {2, "Grace", 80}}, .count = 2};
  if (!same_rows(&t, &before)) {
    puts("FAIL insertion state");
    return 1;
  }
  if (insert_row(&t, (Row){2, "Other", 0}) != DUPLICATE ||
      !same_rows(&t, &before)) {
    puts("FAIL duplicate preservation");
    return 1;
  }
  if (update_score(&t, 2, 88) != OK) {
    puts("FAIL update status");
    return 1;
  }
  before.rows[1].score = 88;
  if (!same_rows(&t, &before)) {
    puts("FAIL update state");
    return 1;
  }
  if (delete_row(&t, 1) != OK) {
    puts("FAIL delete status");
    return 1;
  }
  int i = find_row(&t, 2);
  if (t.count != 1 || i < 0 || (size_t)i >= t.count ||
      t.rows[i].id != 2 || strcmp(t.rows[i].name, "Grace") != 0 ||
      t.rows[i].score != 88) {
    puts("FAIL final state");
    return 1;
  }
  display(&t);
  puts("table contract passed");
  return 0;
}
