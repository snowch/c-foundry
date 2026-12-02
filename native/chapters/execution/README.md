# Chapter 24: Query execution

Part 5: Build TinyDB. Teaching baseline: C17.

Learn how a query scans, filters, projects, orders and summarizes rows. The first five examples are isolated direct C operators; the final example connects the supported single-statement INSERT and SELECT parser to the actual operators it implements. Connect the same logical scan and predicate to actual memory access order and optional scalar-versus-SIMD comparison; neither model changes the supported SQL grammar.

## Outcomes

- Scan and filter only initialized rows.
- Separate projection and ordering from storage mutation.
- Evaluate aggregates with defined empty-input behavior.
- Predict ordered row indices from independent unsigned lane comparisons and a bounded scalar tail.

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

## 24.3 Selecting columns

Projection chooses the result fields. It does not remove fields from storage.

Also editable and runnable inline in the browser course. Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft.

The display loop prints id and name for every live row. score remains stored in the same Row objects. This direct C operator demonstration does not extend the SELECT * grammar to accept column lists. Ordinary SQL SELECT without DISTINCT can preserve multiple result rows with identical projected values; DISTINCT is separate. An ordered index list from a filter can select which stored rows to project. A row index refers to the current storage position, not the primary key; projection is a separate operation.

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
  for (size_t i=0; i<t.count; ++i)
    printf("%" PRIu32 " | %s\n", t.rows[i].id, t.rows[i].name);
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

**Predict before running:** Which original fields remain stored even when the output omits those fields?

Output:

```text
1 | Ada
2 | Grace
3 | Ken
```

Each output line omits the score, but all three original scores remain in the table. Filtering chooses rows; projection chooses result columns.

**Stored fields and the projected output**

| Stored Row | Output fields | Stored score |
| --- | --- | --- |
| 1 \| Ada \| 90 | 1 \| Ada | 90 |
| 2 \| Grace \| 80 | 2 \| Grace | 80 |
| 3 \| Ken \| 90 | 3 \| Ken | 90 |

**Watch for:** Do not erase unselected fields from the table while formatting a query result.

**Check:** Does projection delete stored columns?

1. No
2. Yes

<details><summary>Answer</summary>

No. It controls the result representation, not the underlying row schema.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/execution/3). If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Replace t.rows[i].id in the printf argument with t.rows[i].score, keeping PRIu32 and the name argument. Predict the three output lines. Then add display(&t); before return 0 to verify the original IDs and all stored fields remain.

**Extend the example:** Restore the starter. Replace the whole printf with printf("%" PRIu32 "\n", t.rows[i].score);. Predict 90, 80, 90 on three lines. Duplicate projected scores are retained. The example prints fields directly; a typed operator could instead return a bounded array of value records.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)

Native source: `native/examples/execution-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=execution-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## 24.5 Simple aggregation

An aggregate combines rows into a summary. Decide on the empty-input result before dividing.

Also editable and runnable inline in the browser course. Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft.

At most eight uint32_t scores sum to at most 8 × UINT32_MAX, which fits uint64_t. Accumulate in this wide type; convert sum to double before division to preserve a fractional result. The conditional divides only when count is nonzero. This direct C example chooses count=0, sum=0 and average=0.00 for empty input. Standard SQL COUNT(*) returns zero for an empty result, while SUM and AVG return NULL. This demo has no nullable fields or aggregate syntax. The previous SIMD filter finds selected indices; an aggregate may instead combine many values into one result. Distinguish independent comparisons from dependent accumulation and the separate pipeline model below. The second scheduling model separates a ready operand from issue and ordered retirement. Predict which independent load could issue while an older addition waits, then compare the invented cycle counts without treating them as actual C or processor timing.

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
  uint64_t sum = 0;
  for (size_t i=0; i<t.count; ++i) sum += t.rows[i].score;
  double average = t.count ? (double)sum / (double)t.count : 0.0;
  printf("count=%zu sum=%" PRIu64 " average=%.2f\n", t.count, sum, average);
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

**Predict before running:** What are the successive sums and the formatted final average?

Output:

```text
count=3 sum=260 average=86.67
```

The scores are 90, 80, 90; the running sum is 90, 170, 260. The mean is approximately 86.666…, printed as 86.67. A wide accumulator prevents wrapping on the bounded maximum sum.

**Running aggregate in the original scan**

| Input score | New sum | Rows processed |
| --- | --- | --- |
| 90 (Ada) | 90 | 1 |
| 80 (Grace) | 170 | 2 |
| 90 (Ken) | 260 | 3 |

**Watch for:** Widening a result after arithmetic does not repair an overflow that already occurred in the original type.

**Check:** When is division for average permitted?

1. When the input count is nonzero
2. For every possible table state

<details><summary>Answer</summary>

When the input count is nonzero. Empty input requires a separate result policy.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/execution/5). If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Change Ken’s score from 90 to 100. Predict count, sum and average before running. Explain why count stays fixed. Restore and remove all three checked insertion lines to observe the explicit empty policy.

**Extend the example:** Restore the starter. Replace the three scores with UINT32_MAX (keep the three distinct IDs). Predict sum=12884901885 and average=4294967295.00. Verify that the 64-bit accumulator does not wrap.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)

**Use the documentation (optional):** Is a query’s specified result order the same thing as the order in which a scan happens to visit rows?

<details><summary>Compare your answer</summary>

No. Read the reference’s ORDER BY contract. A current scan order is an implementation detail unless the query contract explicitly specifies ordering.

</details>

Native source: `native/examples/execution-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=execution-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 24.6 Separating parsing, validation, and execution

Turn complete SQL into a typed Statement, validate its schema, then execute a table operation. Keep result collection separate from formatting.

Also editable and runnable inline in the browser course. Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft.

query calls parse then execute; execute validates its public typed input even if it came from somewhere other than parse. Invalid or unknown statement kinds are rejected. INSERT uses insert_row, which reports duplicate and full table separately. SELECT scans live rows and copies matches into a bounded Result; result publication takes place only on success. No mutation occurs for SELECT. Parsing, schema and execution errors retain the earlier stage, and rejection preserves both table and result. ORDER BY and LIMIT are standalone workshop helper operations, not yet recognized by the SQL grammar. Logical success does not guarantee delivery of printf output. Inspect executor.c for the new operator; parser.c, lexer.c and table.c are the previously studied components. The typed input Table and output Result obey their bounded count contracts; order_limit sorts a valid Result without changing the original table. The separate machine filter is not a new parser or SQL operator implementation. Keep grammar validation, bounded result collection and publication unchanged; optimize only a defined operator after verifying equivalent results.

### A query passes through distinct responsibilities

Parsing syntax is different from validating and executing it.

A SQL source string is tokenized and parsed into a statement representation. Validation checks supported operations and schema rules. Planning chooses a strategy such as a scan or index lookup. Execution performs that strategy and produces rows or an error. These boxes name responsibilities; small implementations can combine some stages.

A conceptual pipeline, not evidence that every SQL feature or optimizer transformation is implemented.

### main.c

```c
#include <inttypes.h>
#include <stdio.h>
#include "executor.h"

int main(void) {
  Table t = {.count = 0};
  Result result = {.count = 0};
  const char *sql[] = {"INSERT INTO people VALUES (1, 'Ada', 90);",
                       "SELECT * FROM people WHERE id = 1;"};
  for (size_t i = 0; i < sizeof sql / sizeof *sql; ++i) {
    Error error = query(&t, sql[i], &result);
    if (error.stage != ACCEPTED) {
      printf("%s", stage_name(error.stage));
      if (error.stage == LEXICAL || error.stage == GRAMMAR) printf(" offset=%zu", error.offset);
      printf(" expected=%s\n", error.expected);
      continue;
    }
    for (size_t j=0; j<result.count; ++j)
      printf("%" PRIu32 " | %s | %" PRIu32 "\n", result.rows[j].id,
             result.rows[j].name, result.rows[j].score);
    printf("matched=%zu\n", result.count);
  }
  printf("rows=%zu\n", t.count);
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

### lexer.h

```c
#ifndef LEXER_H
#define LEXER_H
#include <stdint.h>
typedef enum {
  END,
  WORD,
  NUMBER,
  STRING,
  SEMI,
  LP,
  RP,
  COMMA,
  STAR,
  EQUAL,
  BAD
} Token;
typedef struct {
  const char *p;
  char text[32];
  uint32_t number;
  const char *start;
} Lexer;
Token next(Lexer *l);
const char *token_name(Token t);

#endif
```

### lexer.c

```c
#include "lexer.h"
#include <stddef.h>

Token next(Lexer *l) {
  while (*l->p == ' ' || *l->p == '\t' || *l->p == '\n' || *l->p == '\r')
    ++l->p;
  l->start = l->p;
  unsigned char ch = (unsigned char)*l->p;
  l->text[0] = 0;
  if (!ch)
    return END;
  if (ch >= '0' && ch <= '9') {
    uint32_t n = 0;
    do {
      unsigned digit = (unsigned)(*l->p - '0');
      if (n > (UINT32_MAX - digit) / 10)
        return BAD;
      n = n * 10 + digit;
      ++l->p;
    } while (*l->p >= '0' && *l->p <= '9');
    l->number = n;
    return NUMBER;
  }
  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {
    size_t n = 0;
    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||
           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {
      if (n + 1 == sizeof l->text)
        return BAD;
      l->text[n++] = *l->p++;
    }
    l->text[n] = 0;
    return WORD;
  }
  ++l->p;
  if (ch == '\'') {
    size_t n = 0;
    for (;;) {
      if (!*l->p)
        return BAD;
      if (*l->p == '\'' && l->p[1] != '\'') {
        ++l->p;
        l->text[n] = 0;
        return STRING;
      }
      if (n + 1 == sizeof l->text)
        return BAD;
      l->text[n++] = *l->p;
      if (*l->p == '\'')
        ++l->p;
      ++l->p;
    }
  }
  switch (ch) {
  case ';':
    return SEMI;
  case '(':
    return LP;
  case ')':
    return RP;
  case ',':
    return COMMA;
  case '*':
    return STAR;
  case '=':
    return EQUAL;
  default:
    return BAD;
  }
}
const char *token_name(Token t) {
  const char *names[] = {"END", "WORD", "NUMBER", "STRING", "SEMI", "LP",
                         "RP", "COMMA", "STAR", "EQUAL", "BAD"};
  return names[t];
}
```

### parser.h

```c
#ifndef PARSER_H
#define PARSER_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "table.h"
typedef enum { INSERT_STMT, SELECT_STMT } Kind;
typedef struct {
  Kind kind;
  Row row;
  bool filtered;
  uint32_t key;
} Statement;

typedef enum { ACCEPTED, LEXICAL, GRAMMAR, SCHEMA, EXECUTION } Stage;
typedef struct { Stage stage; size_t offset; const char *expected; } Error;
const char *stage_name(Stage stage);
bool parse(const char *sql, Statement *out, Error *error);
bool validate(const Statement *s, Error *error);
Error check_or_insert(Table *t, const char *sql);

#endif
```

### parser.c

```c
#include "parser.h"
#include "lexer.h"
#include <string.h>

const char *stage_name(Stage stage) {
  const char *names[] = {"accepted", "lexical", "grammar", "schema", "execution"};
  return names[stage];
}
bool match(Lexer *l, Token got, Token want, const char *word,
           const char *sql, Error *error) {
  if (got == want && (!word || strcmp(l->text, word) == 0)) return true;
  *error = (Error){got == BAD ? LEXICAL : GRAMMAR,
                   (size_t)(l->start - sql), word ? word : token_name(want)};
  return false;
}
bool take(Lexer *l, Token want, const char *word, const char *sql, Error *error) {
  return match(l, next(l), want, word, sql, error);
}

bool parse(const char *sql, Statement *out, Error *error) {
  Lexer l = {.p = sql};
  Statement s = {0};
  *error = (Error){ACCEPTED, 0, ""};
  Token first = next(&l);
  if (first == WORD && strcmp(l.text, "INSERT") == 0) {
    s.kind = INSERT_STMT;
    if (!take(&l, WORD, "INTO", sql, error) ||
        !take(&l, WORD, "people", sql, error) ||
        !take(&l, WORD, "VALUES", sql, error) ||
        !take(&l, LP, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;
    s.row.id = l.number;
    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, STRING, NULL, sql, error)) return false;
    memcpy(s.row.name, l.text, strlen(l.text) + 1);
    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;
    s.row.score = l.number;
    if (!take(&l, RP, NULL, sql, error) || !take(&l, SEMI, NULL, sql, error)) return false;
  } else if (first == WORD && strcmp(l.text, "SELECT") == 0) {
    s.kind = SELECT_STMT;
    if (!take(&l, STAR, NULL, sql, error) || !take(&l, WORD, "FROM", sql, error) ||
        !take(&l, WORD, "people", sql, error)) return false;
    Token t = next(&l);
    if (t == WORD && strcmp(l.text, "WHERE") == 0) {
      if (!take(&l, WORD, "id", sql, error) || !take(&l, EQUAL, NULL, sql, error) ||
          !take(&l, NUMBER, NULL, sql, error)) return false;
      s.filtered = true;
      s.key = l.number;
      t = next(&l);
    }
    if (!match(&l, t, SEMI, NULL, sql, error)) return false;
  } else {
    *error = (Error){first == BAD ? LEXICAL : GRAMMAR,
                     (size_t)(l.start - sql), "INSERT or SELECT"};
    return false;
  }
  if (!take(&l, END, NULL, sql, error)) return false;
  *out = s;
  return true;
}
bool validate(const Statement *s, Error *error) {
  *error = (Error){ACCEPTED, 0, ""};
  if (s->kind == SELECT_STMT) return true;
  if (s->kind == INSERT_STMT && s->row.id && s->row.name[0] &&
      memchr(s->row.name, 0, sizeof s->row.name)) return true;
  *error = (Error){SCHEMA, 0, "valid kind, positive inserted ID and terminated nonempty name"};
  return false;
}

Error check_or_insert(Table *t, const char *sql) {
  Statement s = {0};
  Error error;
  if (!parse(sql, &s, &error) || !validate(&s, &error)) return error;
  if (s.kind == INSERT_STMT) {
    Status status = insert_row(t, s.row);
    if (status == DUPLICATE) error = (Error){EXECUTION, 0, "new key"};
    else if (status == FULL) error = (Error){EXECUTION, 0, "available capacity"};
    else if (status != OK) error = (Error){EXECUTION, 0, "valid row"};
  }
  return error;
}
```

### executor.h

```c
#ifndef EXECUTOR_H
#define EXECUTOR_H
#include "parser.h"
typedef struct { Row rows[TABLE_CAP]; size_t count; } Result;
Error execute(Table *t, const Statement *s, Result *out);
Error query(Table *t, const char *sql, Result *out);
void order_limit(Result *result, size_t limit);
#endif
```

### executor.c

```c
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
```

**Predict before running:** How many result rows does each command produce, and how many rows stay in storage?

Output:

```text
matched=0
1 | Ada | 90
matched=1
rows=1
```

The INSERT appends Ada and returns an empty result (matched=0). The SELECT with id=1 returns a copied Row and matched=1. rows=1 is the stored table’s count. The result can be inspected without interpreting printed output. A missing key produces matched=0 without removing the stored row.

**Actual pipeline for the starter**

| Command | After parse/validate | Execution effect | Result rows |
| --- | --- | --- | --- |
| INSERT | Typed Row | Append Ada | 0 |
| SELECT WHERE id=1 | Predicate flag and key | Read copied Ada | 1 |

**Watch for:** Do not describe ORDER BY or SUM as accepted SQL until their grammar, validation, and executor paths are implemented together.

**Check:** Which stage is allowed to mutate the table?

1. Tokenization as soon as INSERT is seen
2. Execution after successful parsing and validation

<details><summary>Answer</summary>

Execution after successful parsing and validation. Malformed or invalid statements must leave stored state untouched.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/execution/6). If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Change only the SELECT key from 1 to 2. Predict both matched counts and rows, then run. The valid SELECT returns no rows; storage still contains Ada.

**Extend the example:** Restore the starter. Insert an additional string immediately after the successful INSERT: "INSERT INTO people VALUES (1, 'Other', 9);", (the trailing comma separates array elements). Run and observe execution expected=new key, followed by the original Ada row and rows=1. Repeat independently with ID zero and an incomplete INSERT; observe schema and grammar instead. Compare all logical fields in the contract workshop.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)

Native source: `native/examples/execution-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=execution-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Extend the bounded typed SELECT result with one earlier operator.

1. First run the original INSERT and SELECT. Choose Open Browser Linux below and run make check-examples PART=5 to execute the independent native contract (look for PASS execution contract; order checks=720). In the Browser Linux source editor, select native/chapters/execution/contract.c to read or copy the fixture. To run the same fixture inline, first export the current main.c draft, then replace only the main.c tab below with that file’s complete contents; leave the helper tabs unchanged. Run code and expect execution contract passed; order checks=720. Restore the original main if needed before extending the grammar; retain the saved draft and paste it back when finished.
2. Add optional ordered and limit fields to Statement in parser.h. In parser.c, accept ORDER BY score LIMIT 2 (or another unsigned limit) after the optional WHERE and before the required semicolon. Validate that these new fields are meaningful only for SELECT. Preserve all existing grammar and rejection behavior.
3. After collecting SELECT rows, call the supplied order_limit helper only for the ordered form. Preserve the original storage order. Keep result collection separate from output.
4. Test an empty table, fewer than two matches, ties, zero limit and a limit above the result count. Test no ORDER BY, malformed order/limit syntax, duplicate insertion and preserved state.
5. Before changing the grammar, compare the machine lesson’s scalar and SIMD results, including high-bit unsigned scores and a partial tail. Explain why the selected indices remain in storage order and why this test does not implement a new SQL clause.

### Check your work

- Compare complete sorted result rows with an independent minimum-selection reference, including tie ID and original storage order.
- The provided contract verifies current grammar, operators and state preservation; extend it to cover your newly accepted SQL syntax before marking this workshop complete.
- Verify identical selected indices and count on the actual supported compiler backend; distinguish the hypothetical lane model from a native measurement.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=5
```

Chapter workspace command: `make chapter CHAPTER=execution`.

Generated from dist/part5.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/execution
