# Simple aggregation

Complete Linux example, ready to edit and run in the browser terminal.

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

