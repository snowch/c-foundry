# Defining and testing an isolation contract

Complete Linux example, ready to edit and run in the browser terminal.

## 63.3 Defining and testing an isolation contract

An isolation contract states which anomalies are allowed across a transaction’s sequence of operations. Protecting each statement does not automatically provide repeatable reads.

Also editable and runnable inline in the browser course.

This sequential fixture begins a reader with a private copy of a simple two-field Versioned object. Its first statement also reads the live value 10 at version 1. Another logical session commits 20 at version 2; a second independent statement reads that new committed value. The private saved copy remains 10 at version 1, so two reads from it agree. Print both value and version; a commit can keep the same numeric value while changing the version. This distinguishes two precise one-row policies, not general READ COMMITTED or repeatable-read conformance. The actual 10@1 then20@2 is a nonrepeatable read: the same logical item changes between statements after another commit. A dirty read would observe another transaction's uncommitted working value; a phantom is a change in the set of rows satisfying a repeated predicate; write skew occurs when transactions read a shared invariant and commit disjoint changes whose combination violates it. The following fixed histories are reasoning models, not an implementation of SQL isolation levels. Revisit the [Chapter 22 table API workshop](https://snowch.github.io/c-foundry/#/chapter/tables/practice) for the independent full-row oracle. A write conflict is an incompatible attempt to change the same item, such as the stale version rejected in 54.2; a consistency invariant is a required property of the committed state. A saved snapshot by itself does not establish serializability (equivalence to some serial order of whole transactions).

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stdio.h>

typedef struct { int value; unsigned version; } Versioned;

bool compare_commit(Versioned *db, unsigned observed, int value) {
    if(db->version!=observed || db->version==UINT_MAX) return false;
    db->value=value; ++db->version;
    return true;
}

int main(void) {
    Versioned db={10,1};
    Versioned saved=db;
    Versioned first=db;
    if(!compare_commit(&db,db.version,20)) return 1;
    Versioned second=db;
    printf("statement_reads=%d@%u,%d@%u same_value=%d same_version=%d\n",
           first.value,first.version,second.value,second.version,
           first.value==second.value,first.version==second.version);
    printf("snapshot_reads=%d@%u,%d@%u\n",
           saved.value,saved.version,saved.value,saved.version);
    return 0;
}
```

Output:

```text
statement_reads=10@1,20@2 same_value=0 same_version=0
snapshot_reads=10@1,10@1
```

The actual statement version changes from 1 to 2, while the saved value and version remain unchanged. In the edited same-value case, equal values do not prove a repeated snapshot because the versions still differ.

**Separate deterministic anomaly histories to reason about (not executed by the one-key starter)**

| Anomaly / initial state | Exact history | Observed and final state / forbidden by |
| --- | --- | --- |
| Dirty read; committed X=10 | Writer sets uncommitted working20; reader observes20; writer rolls back | Observed20, final10. Committed-read policy forbids20 before commit. |
| Nonrepeatable read; X=10@1 | A reads10@1; B commits20@2; A rereads | Observed10,20; final20. Per-statement committed reads allow; stable saved copy would return10,10. |
| Phantom; only ID1 Ada90 matches score>=80 | A reads IDs{1}; B inserts ID2 Grace85 and commits; A repeats predicate | Observed{1} then{1,2}; final both rows. A stable snapshot of that predicate must exclude the later row. |
| Write conflict; X=10@1 | A and B observe1; A commits11@2; B attempts12 with stale1 | B rejects; final11@2. Version check forbids stale write. |
| Write skew; (a,b)=(1,1), at least one must be1 | A and B each read both1; A writes a=0; B writes b=0; both commit without cross-check | Final(0,0) violates invariant. A serializing check must reject or recompute at least one write. |

### A copied snapshot differs from a new statement read

Which value and version does each policy see?

The reader copies 10/version1, reads the live first statement, another session commits 20/version2, and the second statement sees 20/version2. Both saved-copy reads remain 10/version1. The exact output distinguishes both value and version.

This is one copied object, not full multi-row database isolation. The separate same-value edit still changes the live version.

**Watch for:** A private copy of one row is not a database snapshot of all rows, predicates or ranges. A full isolation contract must define multi-row membership, phantoms and write conflicts; test those schedules before assigning a standard isolation name.

**Check:** If both statement reads show value 10, what still might have changed?

1. The committed version; equal values do not prove repeatable snapshot
2. Nothing; equal values prove all isolation properties

<details><summary>Answer</summary>

The committed version; equal values do not prove repeatable snapshot. The independently advancing version reveals a new commit even if the numeric value is unchanged.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/isolation/3). Change the value argument in compare_commit(&db,db.version,20) to 10. Run code: statement_reads=10@1,10@2 same_value=1 same_version=0; snapshot_reads=10@1,10@1. Explain what each policy read and why equal values do not establish snapshot isolation.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

**Use the documentation (optional):** Can a reader infer a database’s isolation guarantee merely because each individual access uses a lock?

<details><summary>Compare your answer</summary>

No. The isolation contract concerns the visibility and ordering of complete operations or transactions. Lock scope, publication, and the permitted schedules determine the guarantee.

</details>

Native source: `native/examples/isolation-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=isolation-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

