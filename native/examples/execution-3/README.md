# Selecting columns

Complete Linux example, ready to edit and run in the browser terminal.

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

