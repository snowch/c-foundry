# Chapter 21: A database from first principles

Part 5: Build TinyDB. Teaching baseline: C17.

Start with one in-memory table. Decide which rows it can hold, what identifies each row, and how a command succeeds or rejects before adding a query language or persistent storage.

## Outcomes

- Separate logical rows, storage, indexes, and execution.
- Specify commands and observable failures.
- Use acceptance tests as a development boundary.

## 21.1 Records, tables, schemas, and keys

A row groups values for one record. A table contains rows with a common schema of named fields and value rules. A key identifies a row uniquely within that table.

Row contains id, name and score. The ID is uint32_t and the table requires it to be nonzero and unique. name is a 32-byte char array containing a nonempty terminated byte string, with at most 31 bytes before the first zero. score is uint32_t and may be zero through UINT32_MAX. Table holds at most eight rows; only rows below count are live. insert_row validates the row, rejects duplicates and full capacity, then copies it. This in-memory struct does not specify an on-disk encoding.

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
  if (insert_row(&t, (Row){1, "Ada", 90}) != OK)
    return 1;
  display(&t);
  return 0;
}
```

**Predict before running:** Which fields stay the same if Ada’s score changes?

Output:

```text
1 | Ada | 90
```

The table starts with count zero. The successful insertion copies ID 1, Ada and score 90 into rows[0], then increments count to one. display prints the row. The embedded name array is copied along with the other fields.

**Rules for one Row**

| Field | Representation | Table rule |
| --- | --- | --- |
| id | uint32_t | Nonzero and unique |
| name | char[32] | Nonempty terminated sequence, at most 31 bytes before zero |
| score | uint32_t | 0 through UINT32_MAX |

### One row is live; the other slots are capacity

Which slots may display inspect after this insertion?

Which slots may display inspect after this insertion? Table after insert_row: index 0 = 1, index 1 = spare, index 2 = spare, index 3 = spare, index 4 = spare, index 5 = spare, index 6 = spare, index 7 = spare. count=1; capacity=8. Row 0 is ID 1, Ada, score 90.. Only rows[0..count) are stored records. Unused capacity is not seven additional database rows.

Only rows[0..count) are stored records. Unused capacity is not seven additional database rows. Illustration of the supplied example; edits do not update this picture.

**Watch for:** A struct declaration alone cannot enforce unique keys or guarantee portable serialized bytes.

**Check:** Where is ID uniqueness enforced?

1. The table insertion operation
2. The uint32_t type

<details><summary>Answer</summary>

The table insertion operation. The type limits numeric representation, not relationships between rows.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/database-foundations/1). Change the inserted score from 90 to 95. Predict and run. Identify the unchanged logical key.

**Extend the example:** Restore the starter and add Status duplicate = insert_row(&t, (Row){1, "Other", 10}); followed by printf("duplicate=%d\n", duplicate == DUPLICATE); before display. Predict the retained row.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)

**Use the documentation (optional):** Does SQLite’s full SQL reference imply that the course’s TinyDB parser accepts every documented clause?

<details><summary>Compare your answer</summary>

No. SQLite is a comparison reference. TinyDB accepts only its explicitly implemented and tested grammar; unsupported syntax must be rejected.

</details>

Native source: `native/examples/database-foundations-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=database-foundations-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 21.2 Storage, indexes, and query execution

Storage holds the rows. An index can locate candidates, and execution determines which rows meet the requested conditions. These roles have different contracts.

The starter searches rows directly with find_row. A predicate is a test deciding whether a row qualifies; this lookup tests equality of its ID. A future index can map a key to a row position or stable identifier, but the same predicate must still be honored. Insertion order, deletion and relocation can change a row’s position. Its logical ID remains the same while that logical row exists. The caller checks insertion results and the returned position before accessing storage.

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
  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;
  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;
  int i = find_row(&t, 2);
  if (i < 0) puts("missing");
  else printf("position=%d id=%" PRIu32 "\n", i, t.rows[i].id);
  return 0;
}
```

**Predict before running:** Where will Grace be stored if she is inserted first?

Output:

```text
position=1 id=2
```

Ada is stored at position 0 and Grace at position 1. find_row searches ID 2 and returns position 1. The position is the zero-based storage index; ID 2 is the logical key.

### Follow the ID lookup

- Line 35. Append Ada at position 0. The logical ID is 1. (Live rows by index = 0: 1 | Ada | 90, Requested ID = —, Scan position = —)
- Line 36. Append Grace at position 1. The logical ID is 2. (Live rows by index = 0: 1 | Ada | 90; 1: 2 | Grace | 80, Requested ID = —, Scan position = —)
- Line 19. Start lookup of ID 2 at index 0. Stored ID 1 does not match. (Live rows by index = 0: 1 | Ada | 90; 1: 2 | Grace | 80, Requested ID = 2, Scan position = 0)
- Line 19. Compare position 1. The stored ID matches the requested key. (Live rows by index = 0: 1 | Ada | 90; 1: 2 | Grace | 80, Requested ID = 2, Scan position = 1)
- Line 39. Print the checked result. The returned position is valid and the ID remains distinct. (Live rows by index = 0: 1 | Ada | 90; 1: 2 | Grace | 80, Requested ID = 2, Scan position = 1)

**Watch for:** Treating array positions as permanent row IDs breaks references when rows move.

**Check:** Which identifier should survive physical relocation?

1. The current array position
2. The logical row ID

<details><summary>Answer</summary>

The logical row ID. Identity belongs to the schema contract rather than the current layout.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/database-foundations/2). Swap the two checked insertion statements, keeping their arguments unchanged. Predict position and id, then run.

**Extend the example:** Restore and change find_row(&t, 2) to find_row(&t, 9). Verify missing is printed without indexing the array.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)

Native source: `native/examples/database-foundations-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=database-foundations-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 21.3 Designing a deliberately small database

Limit the first database to an observable contract that can be tested. The implementation is the mechanism used to satisfy that contract.

The initial table has room for eight records with nonzero unique IDs and nonempty terminated names. A successful insert appends a copy, and a rejected insert preserves the existing logical records. Selection follows the order of the currently stored rows. Persistence, transactions, simultaneous clients, Unicode-aware comparison and general SQL need separate later components and contracts.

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
  Status first = insert_row(&t, (Row){1, "Ada", 90});
  Status again = insert_row(&t, (Row){1, "Other", 0});
  printf("inserted=%d duplicate=%d second_ok=%d rows=%zu\n",
         first == OK, again == DUPLICATE, again == OK, t.count);
  display(&t);
  return 0;
}
```

**Predict before running:** Which status field shows that the second call actually inserted a row?

Output:

```text
inserted=1 duplicate=1 second_ok=0 rows=1
1 | Ada | 90
```

The first call succeeds. The second attempts ID 1 again and returns DUPLICATE. The second_ok field is false. The count remains one, and the displayed ID, name and score confirm the complete surviving row for this fixture.

### Observe accepted and rejected insertion

- Line 40. Start with an empty table. All slots are spare. (Table count = 0, Current records = —, Result = —)
- Line 30. Commit the valid first row. The ID and name checks passed and capacity remains. (Table count = 1, Current records = 1 | Ada | 90, Result = OK)
- Line 26. Reject the second row’s repeated ID. The original table is unchanged. (Table count = 1, Current records = 1 | Ada | 90, Result = DUPLICATE)
- Line 45. Display the retained row after reporting both statuses. Each logical field is observable. (Table count = 1, Current records = 1 | Ada | 90, Result = second_ok=0)

**Watch for:** Implementing a feature’s happy path without its error contract does not complete the feature.

**Check:** Under the original duplicate-rejection contract, what happens to the existing row when insertion repeats its ID?

1. It remains unchanged
2. It is silently replaced

<details><summary>Answer</summary>

It remains unchanged. The initial insertion contract rejects duplicate IDs.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/database-foundations/3). Change only the second row’s ID from 1 to 2. Predict inserted, duplicate, second_ok and rows and both displayed records. Run and check the second acceptance status.

**Extend the example:** Restore and keep the second ID 1 while changing its name to an empty string. Add printf("invalid=%d\n", again == INVALID); before display. Predict invalid and duplicate. Validation is checked before duplicate detection.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)

Native source: `native/examples/database-foundations-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=database-foundations-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 21.4 Building a command loop

Read one complete command line, determine its operation and execute it. After rejecting a line, maintain the boundary with the following line.

The grammar accepts only insert-demo and select as entire command strings. read_line consumes bytes up to LF or EOF even if a line exceeds the limit. The 65-byte buffer can hold 63 payload bytes, an optional CR immediately before LF, and the terminating zero. An EOF-terminated line with up to 63 payload bytes is also accepted. Longer lines are drained and rejected once; embedded CR and NUL bytes are invalid. Normal EOF ends the loop, while ferror reports a read failure. The dispatcher runs only on a complete validated terminated string.

### main.c

```c
#include <stdbool.h>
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

typedef enum { END, LINE, TOO_LONG, INVALID_LINE, IO_ERROR } ReadStatus;

ReadStatus read_line(char line[65]) {
  size_t n = 0;
  bool long_line = false, invalid = false;
  int ch;
  while ((ch = getchar()) != EOF && ch != '\n') {
    if (n < 64) line[n++] = (char)ch;
    else long_line = true;
    if (ch == 0) invalid = true;
  }
  if (ch == EOF && ferror(stdin)) return IO_ERROR;
  if (ch == EOF && n == 0 && !long_line) return END;
  if (ch == '\n' && n && line[n - 1] == '\r') --n;
  if (long_line || n > 63) return TOO_LONG;
  for (size_t i = 0; i < n; ++i)
    if (line[i] == '\r') invalid = true;
  if (invalid) return INVALID_LINE;
  line[n] = 0;
  return LINE;
}

void command(Table *t, const char *line) {
  if (strcmp(line, "insert-demo") == 0)
    puts(insert_row(t, (Row){1, "Ada", 90}) == OK ? "inserted" : "rejected");
  else if (strcmp(line, "select") == 0)
    display(t);
  else
    puts("unknown command");
}

int main(void) {
  Table t = {.count = 0};
  char line[65];
  for (;;) {
    ReadStatus status = read_line(line);
    if (status == END) break;
    if (status == IO_ERROR) return 1;
    if (status == TOO_LONG) puts("line too long");
    else if (status == INVALID_LINE) puts("invalid line");
    else command(&t, line);
  }
  return 0;
}
```

**Predict before running:** Will an unknown command prevent the following select from running?

Input: `insert-demo
select
wat`

Output:

```text
inserted
1 | Ada | 90
unknown command
```

The supplied Input contains insert-demo, select and wat on separate lines. The first inserts Ada, the second displays her stored fields, and the third reports unknown command. The same table lives throughout this run. A new run starts empty.

**Accepted command strings and effects**

| Command | Effect |
| --- | --- |
| insert-demo | Insert the fixed record or report rejection |
| select | Display the current stored rows |
| Other line | Report unknown command if the complete line is valid |

**Watch for:** The browser uses batch Input supplied before execution. Its text area can normalize line endings; the native command-line checks use raw bytes for CRLF and embedded-byte cases.

**Check:** Why drain a line that exceeds the buffer?

1. To make the table persistent
2. To prevent its tail being treated as a new command

<details><summary>Answer</summary>

To prevent its tail being treated as a new command. Input framing must remain aligned after rejecting a long command.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/database-foundations/4). Append select on a new line after wat in Input. Predict the full output and run. Verify that the final row matches the earlier display.

**Extend the example:** Enter insert-demo, then a line containing 64 repeated x characters, then select. Expect one too-long report and the retained row. Repeat with 63 x characters to get unknown command instead. Test a final select without a newline.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- [Read ferror(3)](../../manuals/ferror.3.txt) (included) — Distinguish a stream error from ordinary end-of-file.
- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)

Native source: `native/examples/database-foundations-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=database-foundations-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 21.5 Defining behavior and writing acceptance tests

An acceptance test checks behavior promised to the caller. It should remain useful when the implementation changes under the same contract.

The fixture checks the first successful insertion, duplicate rejection, a count of one and a lookup by logical ID. It then checks every logical field of the retrieved row. Failure names the violated check and returns nonzero even with assertions disabled. Required operations happen outside assert. The test still uses the table’s public representation for count and row access, so a future representation change needs an equivalent inspection access method.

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
  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) {
    puts("FAIL first insert");
    return 1;
  }
  if (insert_row(&t, (Row){1, "Other", 0}) != DUPLICATE) {
    puts("FAIL duplicate status");
    return 1;
  }
  int i = find_row(&t, 1);
  if (t.count != 1 || i < 0 || (size_t)i >= t.count || t.rows[i].id != 1 ||
      strcmp(t.rows[i].name, "Ada") != 0 || t.rows[i].score != 90) {
    puts("FAIL retained row");
    return 1;
  }
  puts("acceptance: insert duplicate preserve passed");
  return 0;
}
```

**Predict before running:** Should changing the name of an already rejected duplicate alter the test result?

Output:

```text
acceptance: insert duplicate preserve passed
```

The first call returns OK and the duplicate returns DUPLICATE. Lookup retrieves ID 1 and the predicate checks ID, name and score against expected values. Only then does the acceptance message appear.

**Watch for:** Putting insertion itself inside assert can remove required behavior when NDEBUG is defined.

**Check:** Should a representation refactor change the acceptance contract?

1. No, unless the public behavior is intentionally revised
2. Yes, tests should mirror every implementation detail

<details><summary>Answer</summary>

No, unless the public behavior is intentionally revised. Contracts allow implementation changes while retaining observable guarantees.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/database-foundations/5). Change the rejected row’s name Other to Grace, retaining ID 1. Predict and run. Then change the retained-score expectation 90 to 95 in the conditional and observe the named failing check. Restore it.

**Extend the example:** Extend the tests to an empty table, zero ID, empty name, a bounded array with no terminator, full capacity and a repeated ID in a full table. Check each returned status and all logical fields of the surviving rows without comparing struct padding.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: SELECT (included in the explanation above) — Compare SQL clause behavior with the deliberately smaller TinyDB grammar.
- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.

**Optional further reading (internet required):**

- [SQLite documentation: SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)

Native source: `native/examples/database-foundations-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=database-foundations-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Define TinyDB’s initial commands and verify their contract.

1. Use the supplied acceptance editor. Test empty lookup, zero ID, empty name and a 32-byte name array filled with nonzero bytes. Do not print an invalid string.
2. Insert eight distinct records, attempt a ninth, and then attempt an existing ID while full. Check the exact FULL and DUPLICATE statuses. Before each rejected operation copy the logical table and compare count, IDs, names and scores afterwards.
3. Run the command-loop lesson with valid commands, exact-fit and overlong lines, and a missing final LF. The native checks in make check-examples PART=5 also exercise raw CRLF, embedded CR and NUL bytes. Verify that rejection preserves the next command boundary.

### Check your work

- A successful insert preserves the key and copies the embedded name. Rejected operations preserve all live records. Capacity is eight and the status order is validity, duplicate, then capacity.
- Each valid line is processed once, and a rejected long or malformed line leaves the following command boundary intact.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=database-foundations-5
```

Chapter workspace command: `make chapter CHAPTER=database-foundations`.

Generated from dist/part5.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/database-foundations
