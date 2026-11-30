# Ordering and limiting results

Complete Linux example, ready to edit and run in the browser terminal.

## 24.4 Ordering and limiting results

ORDER BY determines result order; LIMIT keeps at most a requested number. Taking a prefix before ordering may change which rows are returned.

Also editable and runnable inline in the browser course. Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft.

The direct C operator copies the count live rows into a disjoint bounded result array. qsort compares score ascending, then ID ascending to break ties; it does not rely on a stable sort. The output loop checks both limit and count. This fixture reserves eight slots regardless of count; a scalable copy needs O(n) additional row storage. ISO C does not specify qsort’s algorithm or stability. A valid top-k algorithm or appropriate index can reduce work while preserving results. The parser has no ORDER BY or LIMIT syntax yet. A SIMD filter mask does not implement ORDER BY or LIMIT. First select matching rows, then apply the specified ordering and limit; filling a lane batch does not change those semantics.

### main.c

```c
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
```

### table.h

```c
#ifndef TABLE_H
#define TABLE_H
#include <stdint.h>
#include <stddef.h>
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
Status insert_row(Table *t, Row row);

void display(const Table *t);
#endif
```

### table.c

```c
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
```

**Predict before running:** Which two rows are returned after sorting, and would the same two be selected if only the initial prefix were sorted?

Output:

```text
result:
Grace 80
Ada 90
stored:
3 | Ken | 90
1 | Ada | 90
2 | Grace | 80
```

Storage order is Ken90, Ada90, Grace80. Sorted order is Grace80, Ada90, Ken90; ID 1 precedes ID 3 at the tied score. The first two sorted rows differ from the first two stored rows. The printed stored table proves sorting the copy leaves storage untouched.

**Result ordering versus original row positions**

| Storage position | Stored row | Sorted position |
| --- | --- | --- |
| 0 | Ken, 90, ID 3 | 2 |
| 1 | Ada, 90, ID 1 | 1 |
| 2 | Grace, 80, ID 2 | 0 |

### Sort the result before applying LIMIT

Which two records survive ORDER BY score LIMIT 2?

The source records are Ada with ID 1 score 90, Grace with ID 2 score 80, and Ken with ID 3 score 90. The copied result is sorted by ascending score with ID as a tie-breaker: Grace, Ada, Ken. LIMIT 2 then keeps Grace and Ada. The original table order remains unchanged.

This starter happens to return the same two rows if it limits first. The diagram explains operator order; a changed score can make that order affect which rows survive.

**Watch for:** A limit does not generally permit stopping before sorting unless the input already satisfies the requested order or a correct top-k method is used.

**Check:** Which happens first for ORDER BY score LIMIT 2?

1. Choose any two rows, then sort them
2. Establish score order, then choose two rows

<details><summary>Answer</summary>

Establish score order, then choose two rows. The limit applies to the ordered result.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/execution/4). If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Change limit from 2 to 3. Predict all three sorted rows and the unchanged stored order. Then set limit to 0, and to 4, in separate runs. Explain why a limit above count never reads a spare slot.

**Extend the example:** Restore the starter. Change only the count argument in qsort from t.count to limit. Here limit is 2 and count is 3. Predict Ada90, Ken90 instead of Grace80, Ada90. This intentionally sorts only the original prefix so it demonstrates why limiting before ordering can change membership. Restore before experimenting with any other limit.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- [Read qsort(3)](../../manuals/qsort.3.txt) (included) — Check comparator results, element widths, and the absence of a stability guarantee.
- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)

Native source: `native/examples/execution-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=execution-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

