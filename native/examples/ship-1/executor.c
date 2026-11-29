#include "executor.h"
#include <stdlib.h>

Error execute(Table *t, const Statement *s, Result *out) {
  Error error;
  if (!validate(s, &error)) return error;
  Result result = {.count = 0};
  if (s->kind == INSERT_STMT) {
    Status status = insert_row(t, s->row);
    if (status == DUPLICATE) return (Error){EXECUTION, 0, "new key"};
    if (status == FULL) return (Error){EXECUTION, 0, "available capacity"};
    if (status != OK) return (Error){EXECUTION, 0, "valid row"};
  } else {
    for (size_t i=0; i<t->count; ++i)
      if (!s->filtered || t->rows[i].id == s->key)
        result.rows[result.count++] = t->rows[i];
  }
  *out = result;
  return error;
}

Error query(Table *t, const char *sql, Result *out) {
  Statement s;
  Error error;
  if (!parse(sql, &s, &error)) return error;
  return execute(t, &s, out);
}

int by_score(const void *pa, const void *pb) {
  const Row *a = pa, *b = pb;
  if (a->score != b->score)
    return (a->score > b->score) - (a->score < b->score);
  return (a->id > b->id) - (a->id < b->id);
}

/* Workshop helper: the supported SQL parser does not call this yet. */
void order_limit(Result *result, size_t limit) {
  qsort(result->rows, result->count, sizeof result->rows[0], by_score);
  if (limit < result->count) result->count = limit;
}
