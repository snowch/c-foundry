# Table scans

Complete Linux example, ready to edit and run in the browser terminal.

## 24.1 Table scans

A table scan visits logical rows in storage order, not every reserved array slot.

Also editable and runnable inline in the browser course. Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft.

The loop starts at index zero and visits each index i < t.count exactly once. It uses constant cursor state and makes Θ(n) row visits for n logical rows, plus the formatting and output work. The table appends rows and preserves relative order after deletion; SQL without ORDER BY need not promise presentation order. Five spare slots in this fixture are not rows. table.c provides the familiar checked insertion operation. Storage order is the index order used by the filter model in the next lesson. Capacity is not a license to examine uninitialized or spare slots.

### main.c

```c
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

**Predict before running:** How many rows will the scan visit and emit, despite eight reserved slots?

Output:

```text
1 | Ada | 90
2 | Grace | 80
3 | Ken | 90
examined=3 emitted=3
```

The checked inserts store Ada, Grace and Ken at indexes 0, 1 and 2. Each inspection emits exactly one row. The count reports three logical rows, not the eight allocated slots.

**Watch for:** Using capacity instead of count exposes storage that does not belong to the logical table.

**Check:** Which value bounds the scan in main.c?

1. The initialized row count
2. The maximum table capacity

<details><summary>Answer</summary>

The initialized row count. Unused capacity is reserved storage, not query input.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/execution/1). If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Swap the entire first and last checked insert_row calls. Predict the row order and both counters. Run and explain why IDs and contents are unchanged but presentation order changes.

**Extend the example:** Restore the starter. Remove all three checked insertion lines. Predict no row lines and examined=0 emitted=0. In a separate run fill all eight slots with distinct IDs and verify both counters equal eight.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)

Native source: `native/examples/execution-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=execution-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

