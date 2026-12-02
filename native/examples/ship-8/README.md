# Optional workshop: Repair a broken TinyDB with GDB

Complete Linux example, ready to edit and run in the browser terminal.

## 30.8 Optional workshop: Repair a broken TinyDB with GDB

Investigate two logical defects in an isolated TinyDB CLI repair workshop: an update changes the wrong row and a deletion loses an unrelated row. Inspect the mutation with GDB, then verify reopened data. The optional repair fixture is separate from the learner application; keep your verified working archive before experimenting.

An application may exit successfully while violating row identity. The isolated workshop seeds a fresh three-row fixture for each launch, not a database you want to keep. Reproduce failures, state expected retained rows, inspect selection and mutation, repair the student copy and check complete reopened logical rows. The small correct UPDATE example here is separate from that deliberately faulty CLI. Complete the earlier optional GDB lessons first or skip the workshop.

## Optional repair workshop: a broken TinyDB (optional)

Run in the Browser Linux terminal with GDB; the browser CLI does not provide GDB. Starter checks initially fail on purpose. Guide and editable source: `native/debugging/tinydb`.

```sh
make debug-lab LAB=tinydb
```

### Reproduce the contracts

The fresh seed contains IDs 1,2,3: Ada90, Grace80, Linus70. Updating ID2 must preserve the other rows, and deleting one row must preserve the other two. Run the reproduction and then the four starter checks; all four intentionally fail. Record observed and expected row fields before repairing.

```text
make debug-lab LAB=tinydb
make debug-check LAB=tinydb
```

### Trace the UPDATE write

The guided launcher stops in execute. At (gdb), use list execute to locate the current UPDATE score-assignment line; break native/debugging/tinydb/main.c:LINE (replace LINE with the actual number) and continue. Before writing, print statement.id, at and candidate.rows[at].id; compare requested and selected IDs. Choose an unchanged neighbor from the contract and inspect its score, set can-use-hw-watchpoints 0, then watch that field and continue. Record observations before opening the hint. GDB_STATIC=1 is the Browser Linux launcher mode; native Linux can use the default build.

```text
make debug-gdb LAB=tinydb GDB_STATIC=1
```

### Trace the DELETE count

Quit the UPDATE session. Launch the fresh DELETE case below. Use list execute to locate the statement that changes candidate.count; break at that actual line and continue. Inspect candidate.rows[0]@3, candidate.count and table->count. Set a software watchpoint with set can-use-hw-watchpoints 0 and watch candidate.count; continue. Compare before/after count with the expected two surviving rows. A row may still be copied in memory but omitted by an incorrect serialized count.

```text
make debug-gdb LAB=tinydb CASE=delete GDB_STATIC=1
```

### Rebuild and reopen

Quit GDB. Edit the isolated student source native/debugging/tinydb/main.c in Browser Linux’s source editor (Apply edited source), then run the command below to rebuild and verify all four reopened-file checks. Retain both fixes and specify another full expected table independently. The separate reference is a hint, not evidence that your student source passes.

```text
make debug-check LAB=tinydb
```

<details><summary>Hint and separate reference</summary>

The correct slot returned by lookup must also select the destination of an update. Each successful deletion reduces the logical count by exactly one. After trying, inspect the separate .reference/main.c or run make debug-check LAB=tinydb REFERENCE=1.

</details>

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>

typedef struct { unsigned id, score; } Row;

bool update_score(Row *rows, size_t count, unsigned id, unsigned score) {
    for (size_t i = 0; i < count; ++i) {
        if (rows[i].id == id) {
            rows[i].score = score;
            return true;
        }
    }
    return false;
}

int main(void) {
    Row rows[] = {{1, 90}, {2, 80}, {3, 70}};
    if (!update_score(rows, 3, 2, 99)) return 1;
    for (size_t i = 0; i < 3; ++i)
        printf("id=%u score=%u\n", rows[i].id, rows[i].score);
    return 0;
}
```

Output:

```text
id=1 score=90
id=2 score=99
id=3 score=70
```

The correct illustrative update finds ID2, changes only its score to99 and preserves ID1 score90 and ID3 score70. It does not persist a file or test the faulty CLI. The isolated repair checks reopen saved files after the update and three deletion cases.

**Watch for:** Do not fix the shared browser CLI to complete this exercise: edit native/debugging/tinydb/main.c. A successful exit and sanitizer-clean execution cannot establish row identity or preservation. Debug only the isolated fixtures, and check persisted results as well as live memory.

**Check:** Why does the regression reopen the database after the mutation?

1. The in-memory table alone cannot establish that the saved rows are correct
2. Reopening proves that the program is safe under every crash

<details><summary>Answer</summary>

The in-memory table alone cannot establish that the saved rows are correct. Reopening checks the persistence boundary for this completed operation. It does not prove crash durability, transaction isolation, or correctness for every input.

</details>

**Try:** Edit the example in Browser Linux.  Open the isolated native/debugging/tinydb/main.c workshop in Browser Linux. Follow the UPDATE and DELETE investigations separately, repair that student source, then run make debug-check LAB=tinydb from the course root. Confirm the four independent reopened-row regressions pass. The separate terminal example here is the correct in-memory UPDATE demonstration, not the faulty CLI.

**Extend the example:** Follow the concrete extension instructions in native/debugging/tinydb/README.md: retain all four original tests in tools/debug_lab.py, add independently expected mutation status and complete reopened rows for a missing ID or duplicate, or seed a separate one-row fixture and test sole-row deletion. Keep all fixtures isolated.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: debugging a program (included in the explanation above) — Look up breakpoints, stepping, backtraces, and watchpoints in the native debugger.
- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.

**Optional further reading (internet required):**

- [GDB manual: debugging a program](https://sourceware.org/gdb/current/onlinedocs/gdb.html/)
- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)

Native source: `native/examples/ship-8/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-8 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

