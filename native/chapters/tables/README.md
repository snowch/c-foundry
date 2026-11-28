# Chapter 22: Rows and in-memory tables

Part 5: Build TinyDB. Teaching baseline: C17.

Implement insert, find, update and delete. Track the live part of a bounded array, enforce unique IDs, and verify that rejected operations preserve existing rows. find_row returns a position or −1; mutating operations return a Status.

## Outcomes

- Insert, find, update, and delete through an explicit status API.
- Preserve state after rejected operations.
- Check a table’s invariants after operation sequences.

## 22.1 Representing rows with structs

Capacity is how many slots the table reserves. count is how many slots currently belong to its logical sequence.

Table t = {.count = 0}; initializes the count and zero-initializes the other members. The fixed array reserves eight Row objects. Only indices below count belong to the table. A Row assignment copies every member, including the embedded 32-byte name array. Copying a pointer member would copy an address and require a separate ownership rule. A valid stored name is nonempty and terminated within its array. Fixed storage needs no dynamic allocation for these edits but sets a capacity limit.

### main.c

```c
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
  Row source = {7, "Ada", 95};
  if (insert_row(&t, source) != OK) return 1;
  source.name[0] = 'X';
  printf("count=%zu stored=%s source=%s\n", t.count, t.rows[0].name,
         source.name);
  return 0;
}
```

**Predict before running:** Will the copied row change when source.score changes?

Output:

```text
count=1 stored=Ada source=Xda
```

The original source row holds 7, Ada and score 95. The checked insertion copies it into position zero. Changing source.name[0] to X affects only the source object. The stored name remains Ada.

### The stored row has its own embedded name array

Why does changing source.name leave the stored name unchanged?

Why does changing source.name leave the stored name unchanged? After source.name[0] = X: Source Row contains 7 | Xda | 95. source separate struct Source Row; Stored Row · count=1 contains 7 | Ada | 95. t.rows[0] struct assignment copied fields Stored Row · count=1. The fixed Table has capacity 8. Struct assignment copies embedded arrays; pointer members would need a separate ownership policy.

The fixed Table has capacity 8. Struct assignment copies embedded arrays; pointer members would need a separate ownership policy. Illustration of the supplied example; edits do not update this picture.

**Watch for:** Replacing the array with char * would make the same assignment share a target rather than clone it.

**Check:** Does assigning a Row struct copy its embedded char name[32] array?

1. Yes
2. No

<details><summary>Answer</summary>

Yes. A compatible struct assignment copies its array members as part of the struct value.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/tables/1). Change source.name[0] from X to E. Predict count, stored and source, then run. Explain why only the source field changes.

**Extend the example:** After the name edit, add source.id = 9; source.score = 0; and print the stored ID and score with printf("stored_id=%" PRIu32 " stored_score=%" PRIu32 "\n", t.rows[0].id, t.rows[0].score); immediately before return 0. Expect the previous source=Eda output and stored_id=7 stored_score=95.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.
- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.

**Optional further reading (internet required):**

- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)
- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)

**Use the documentation (optional):** Does a C struct declaration serialize a portable database row by itself?

<details><summary>Compare your answer</summary>

No. It describes a C object layout that can include padding and target-specific representation. A portable stored row needs explicit field widths and byte encoding.

</details>

Native source: `native/examples/tables-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=tables-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 22.2 Inserting and selecting records

Insertion adds a valid row when its ID is new and capacity remains. Selection reads the live rows.

find_row scans positions from zero up to count exclusive, returning the matching position or −1 for absence. Check the returned position before using it as an array subscript. With eight possible stored rows, a successful index fits int. insert_row appends and display follows the stored order. A linear lookup takes O(n) worst-case key comparisons for n live rows; full selection visits n rows and also formats their fields.

### main.c

```c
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
void display(const Table *t) {
  for (size_t i = 0; i < t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id, t->rows[i].name, t->rows[i].score);
}

int main(void) {
  Table t = {.count = 0};
  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;
  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;
  display(&t);
  int i = find_row(&t, 99);
  printf("missing=%d\n", i < 0);
  if (i >= 0) printf("position=%d id=%" PRIu32 " name=%s\n",
                     i, t.rows[i].id, t.rows[i].name);
  return 0;
}
```

**Predict before running:** Which storage index identifies Ada?

Output:

```text
2 | Grace | 80
1 | Ada | 90
missing=1
```

Grace, ID 2, is stored first; Ada, ID 1, follows at position 1. The displayed order reflects insertion order. ID 99 is missing, so the caller reports missing=1 without accessing a row.

### Insertion order and live row count

Why does display print Grace before Ada?

Why does display print Grace before Ada? Slot; Inserted record; Included by display?. rows[0]; 2 | Grace | 80; Yes; rows[1]; 1 | Ada | 90; Yes; rows[2..7]; spare capacity; No. . . count=2 and capacity=8. This bounded table preserves insertion order; the ID lookup is a scan. The separate missing=1 result refers to find_row(t,99).

count=2 and capacity=8. This bounded table preserves insertion order; the ID lookup is a scan. The separate missing=1 result refers to find_row(t,99). Illustration of the supplied example; edits do not update this picture.

**Watch for:** Do not cast −1 to size_t and use it as an index.

**Check:** Does the original insert_row implementation maintain ascending ID order?

1. Yes
2. No

<details><summary>Answer</summary>

No. The insertion operation appends rather than maintaining sorted order.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/tables/2). Change find_row(&t, 99) to find_row(&t, 1). Predict missing and the checked matching row, then run.

**Extend the example:** Search for ID 2 and verify position zero. For a separate empty-table test, remove both successful insert statements and confirm the lookup reports missing.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.
- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.

**Optional further reading (internet required):**

- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)
- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)

Native source: `native/examples/tables-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=tables-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 22.3 Duplicate IDs and capacity limits

Rejected insertion must preserve the table. The order of checks specifies the status when several rejection conditions apply.

insert_row checks validity first, then searches for an equal ID, then checks remaining space. INVALID takes precedence over DUPLICATE, and DUPLICATE takes precedence over FULL. A valid new key in a full table returns FULL. Only after every check succeeds does insertion copy the row and increment count. same_rows compares logical count and field values, assuming both inputs satisfy the valid table contract.

### main.c

```c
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
```

**Predict before running:** Which status applies to a repeated valid ID when the table is full?

Output:

```text
duplicate=1 full=1 extra_ok=0 count=8 extra_present=0 reject_preserved=1
```

The loop inserts IDs 1 through 8. Repeating ID 1 returns DUPLICATE, while the valid new ID 99 returns FULL. Both rejected operations compare every live row with its previous state. The printed status flags, count and reject_preserved flag reflect those checks.

**Insertion decision order**

| Condition encountered first | Status | Effect |
| --- | --- | --- |
| Invalid row | INVALID | No change |
| Valid existing ID | DUPLICATE | No change |
| Valid new ID, full table | FULL | No change |
| Valid new ID, spare capacity | OK | Append one row |

### Rejected inserts leave the full table unchanged

Why do both attempts fail while count stays 8?

Why do both attempts fail while count stays 8? Table already contains IDs 1..8; count=capacity=8. Insert ID 1 again. DUPLICATE. The duplicate check runs before the capacity check.; Insert new ID 99. FULL. The ID is new, but no slot remains.. Both rejected operations retain the existing eight rows. A failure status is not an extra row or an increment of count.

Both rejected operations retain the existing eight rows. A failure status is not an extra row or an increment of count. Illustration of the supplied example; edits do not update this picture.

**Watch for:** An API can be inconsistent even if it never crashes: error priority and state preservation need tests too.

**Check:** When insert_row checks duplicates before capacity, what does a duplicate ID return in a full table?

1. DUPLICATE under this documented policy
2. An insertion that overwrites the first row

<details><summary>Answer</summary>

DUPLICATE under this documented policy. Duplicate checking precedes the capacity check.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/tables/3). Change the initial loop bound to TABLE_CAP - 1 without changing either attempted insert. Predict all output fields and run. The extra_present field confirms whether ID 99 is in the table.

**Extend the example:** After filling the table, attempt insert_row(&t, (Row){1, "", 0}) and report whether it returns INVALID. Check that rejection leaves the complete table unchanged.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.
- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.

**Optional further reading (internet required):**

- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)
- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)

Native source: `native/examples/tables-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=tables-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 22.4 Updating and deleting rows

An update changes selected fields of an existing row while preserving its key. Deletion removes a logical row and shifts later rows to preserve their relative order.

update_score finds a matching ID and changes only its score. delete_row finds the matching position and copies each later row one slot left, then decrements count. Both return MISSING before changing anything if lookup fails. A deletion can take O(n) modeled work. A saved position at or after the removed row may now refer to a different logical record or a spare slot, even though the fixed array’s physical storage remains alive. Removed bytes are not guaranteed erased.

### main.c

```c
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
void display(const Table *t) {
  for (size_t i = 0; i < t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id, t->rows[i].name, t->rows[i].score);
}

int main(void) {
  Table t = {.count = 0};
  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;
  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;
  if (update_score(&t, 2, 99) != OK) return 1;
  if (delete_row(&t, 1) != OK) return 1;
  display(&t);
  Status again = delete_row(&t, 1);
  printf("missing=%d count=%zu\n", again == MISSING, t.count);
  return 0;
}
```

**Predict before running:** Which key will remain if Grace is deleted first?

Output:

```text
2 | Grace | 99
missing=1 count=1
```

Ada is at position 0 and Grace at 1. Updating Grace sets her score to 99. Deleting Ada copies Grace to position 0 and reduces count to one. The displayed row is Grace. A second attempt to delete Ada reports missing and leaves count one.

### Follow logical rows through update and removal

- Line 57. Insert Ada. The first live slot holds ID 1. (Position 0 = 1 | Ada | 90, Position 1 = spare, Count = 1)
- Line 58. Insert Grace. The insertion appends rather than sorting. (Position 0 = 1 | Ada | 90, Position 1 = 2 | Grace | 80, Count = 2)
- Line 37. Update only Grace’s score. Both IDs and names remain unchanged. (Position 0 = 1 | Ada | 90, Position 1 = 2 | Grace | 99, Count = 2)
- Line 45. Shift Grace into Ada’s slot. The later record is copied before count decreases. (Position 0 = 2 | Grace | 99, Position 1 = 2 | Grace | 99 (temporary), Count = 2)
- Line 46. Decrease the logical count. Position 1 is now spare storage. (Position 0 = 2 | Grace | 99, Position 1 = spare, Count = 1)
- Line 61. Print the single remaining record. Only index 0 belongs to the sequence. (Position 0 = 2 | Grace | 99, Position 1 = spare, Count = 1)
- Line 63. Report the second deletion attempt. ID 1 is absent and the count stays one. (Position 0 = 2 | Grace | 99, Position 1 = spare, Count = 1)

**Watch for:** Swap-with-last deletion can be faster but changes row order; it needs a different public ordering contract.

**Check:** Does a saved array position remain a stable row identity after deletion?

1. Yes
2. No

<details><summary>Answer</summary>

No. Shifting changes the position-to-row mapping.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/tables/4). Change only the first checked delete_row(&t, 1) to delete_row(&t, 2). Predict the displayed record, missing and final count. Explain why the second deletion now succeeds.

**Extend the example:** Restore the starter. Immediately before the checked update of ID 2, add Status missing=update_score(&t,9,0); then printf("missing_update=%d\n",missing==MISSING); and display(&t);. Compare the printed rows with the initial logical table: ID 1 Ada score 90, ID 2 Grace score 80, count 2. Expect missing_update=1 and both original rows, followed by the usual updated Grace and missing=1 count=1. Restore again. After the final printf, add Status last=delete_row(&t,2); and printf("last_ok=%d count=%zu\n",last==OK,t.count);. Expect last_ok=1 count=0.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.
- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.

**Optional further reading (internet required):**

- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)
- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)

Native source: `native/examples/tables-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=tables-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 22.5 A working in-memory database

Test a sequence of database operations and check returned statuses and logical contents after each phase.

The starter inserts two records and compares them with an independently specified expected table, attempts a duplicate, verifies full logical preservation, updates Grace, compares both rows with expected values, deletes Ada and checks the entire remaining record. The expected score is a separate explicit specification. More extensive state-machine tests compare operations and complete contents with an independent reference model. Persistence and simultaneous access have separate later contracts.

### main.c

```c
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
```

**Predict before running:** Will the existing test pass if the update changes to score 95 but the expected score stays 88?

Output:

```text
2 | Grace | 88
table contract passed
```

Ada and Grace are inserted. Repeating Grace’s ID is rejected, preserving both rows. Grace’s score becomes 88. Removing Ada leaves one row with ID 2, name Grace and score 88, which the final check verifies before printing its success message.

**Watch for:** Passing this sequence does not establish every possible operation ordering or memory-safety property.

**Check:** What should a generated operation test compare?

1. Public results and logical state against a reference
2. Only whether the process prints a pass line

<details><summary>Answer</summary>

Public results and logical state against a reference. An independent model can detect errors that the implementation’s own assumptions would miss.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/tables/5). Change only update_score(&t, 2, 88) to use 95. Run and observe the named failed state check. Restore the starter. To test a separate score-95 scenario, change the actual update from 88 to 95 again, change before.rows[1].score = 88 to 95, and change the final t.rows[i].score != 88 comparison to 95. Predict the successful output and explain why the actual operation and both independently expected comparisons must agree.

**Extend the example:** Add unit cases for update and delete of missing IDs and for removing the final row. Compare the complete table before and after each rejected call.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.
- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.

**Optional further reading (internet required):**

- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)
- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)

Native source: `native/examples/tables-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=tables-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

The graded lookup practice uses a simpler two-field table with 32 rows. The chapter workshop uses the three-field table from the readings and checks the complete operation sequence.

### Insert & query rows

Edit `native/exercises/query.c`, then run:

```sh
make exercise EXERCISE=query
```

## Build it yourself

Verify row operation sequences with an independent reference model.

1. Use the supplied full table editor. Test the three insertion rejection statuses, missing updates and deletions, first/middle/last removal and an empty table.
2. Build a reference for a bounded key domain, storing each key’s expected name and score separately from an ordered list of present IDs. Apply the same operations to this reference and the table, comparing returned status and all logical fields after each operation.
3. Generate repeatable operations with a fixed integer seed, including repeated keys, invalid rows and full tables. On a disagreement print the seed and operation number; rerun only the prefix ending at that operation to inspect the first failure.

### Check your work

- Every live row is valid and uniquely identified. Insert appends, update preserves identity and name, and delete preserves relative order. Every rejected operation leaves the logical state unchanged.
- The reference must compute its own expected statuses and contents. Passing a bounded set of sequences provides regression evidence for those sequences.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=tables-5
```

Chapter workspace command: `make chapter CHAPTER=tables`.

Generated from dist/part5.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/tables
