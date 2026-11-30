# Filtering with WHERE

Complete Linux example, ready to edit and run in the browser terminal.

## 24.2 Filtering with WHERE

A filter selects rows that satisfy a true/false predicate. The full scan still examines every rejected row.

Also editable and runnable inline in the browser course. Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft.

passes compares score with threshold. The loop increments examined once for every logical row before calling passes. Only a true predicate increments matched and emits the row’s name. This is a direct C filter plus name-only display, not a parsed SQL score predicate. There are no null fields or three-valued logic. A later index may reduce candidates but must preserve results. The separate SIMD machine lesson compares a contiguous uint32_t score column rather than loading full Row structs. It groups four initialized scores when a complete batch remains, packs match bits into a mask, emits increasing row indices (the current batch base plus the matching lane number) and uses the scalar predicate for the tail. The score column is not a claim that Row.score fields are contiguous. Run the original C filter and edits first; then predict the lane mask and transfer result in the machine model below. The actual native code uses SSE2 on x86-64 or portable C otherwise.

### main.c

```c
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

**Predict before running:** At threshold 90, which rows satisfy the predicate and how many rows are inspected?

Output:

```text
Ada
Ken
examined=3 matched=2
```

Ada’s score 90 passes, Grace’s 80 fails, Ken’s 90 passes. Two matches come from three inspections; equality with threshold passes.

**Predicate outcomes for the original fixture**

| Row | Score | score ≥ 90 | Emitted |
| --- | --- | --- | --- |
| Ada | 90 | true | Ada |
| Grace | 80 | false | — |
| Ken | 90 | true | Ken |

**Watch for:** Reporting only matching-row count as query work hides rejected-row comparisons.

**Check:** In a full table scan, does emitting two matching rows imply that only two rows were examined?

1. Yes
2. No

<details><summary>Answer</summary>

No. This operator must inspect the predicate for every scanned row.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/execution/2). If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Change threshold from 90 to 80. Predict the three names and both counts. Run, then change threshold to 91 and compare the no-match result. Explain why examined remains three.

**Extend the example:** Restore the starter and remove all three checked insertion lines. The empty table visits no rows and matches none. Restore again and use threshold 90 to observe that equality passes. In the machine lesson, predict and step through threshold 90 and 100; compare the two-full-batches-plus-tail case (predict both masks and the selected indices before stepping), unsigned high-bit case, short and empty input. In native Linux or Browser Linux run python3 tools/check_machine_simd.py --compiler gcc from the course root; repeat with clang if available. Record the actual backend. The guest may use the scalar fallback, not the recorded x86-64 listing.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)

Native source: `native/examples/execution-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=execution-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

