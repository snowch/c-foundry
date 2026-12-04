# Chapter 64: Typed staged transactions

Part 11: Advanced TinyDB. Teaching baseline: C17.

Extend your same eleven-module app with a portable C17 staged transaction and owned snapshot. Use actual db_insert, db_update and db_delete on a private copy, publish once and retain an explicit generation. This is in-memory sequential publication, not persistence or a concurrent lock.

## Outcomes

- Compose bounded typed operations in order into a staged app.
- Preserve complete live rows and output on a later failure.
- Query owned old and fresh snapshots using the preceding analytics and typed selection.

## 64.1 Stage ordered typed operations

Stage the entire initialized application before publishing changes.

Complete [typed operator checkpoint 11](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-eleven) first. Read [transaction boundaries](https://snowch.github.io/c-foundry/#/chapter/multi-client/2). The actual transaction module copies the app and applies three typed operations in order: UPDATE30, DELETE10, INSERT42. No SQL grammar changes. Generation increases once per complete successful batch, not once per operation. A retained copy is independent. Complete the actual learner module at [checkpoint 12](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-twelve). This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.

### main.c

```c
#include "../../projects/tinydb/transaction.h"
#include <stdio.h>
#include <inttypes.h>
static DbApp fixture(void) {
    DbApp a;db_app_init(&a);
    if(db_insert(&a.table,30,"Ada",90)!=DB_OK ||
       db_insert(&a.table,10,"Lin",80)!=DB_OK ||
       db_insert(&a.table,50,"Eve",70)!=DB_OK) { a.table.count=0; }
    return a;
}
int main(void) {
    DbApp a=fixture();DbVersionedApp live={0};DbOwnedSnapshot old={0};
    if(db_versioned_init(&a,&live)!=DB_OK || db_txn_snapshot(&live,&old)!=DB_OK)return 1;
    DbTransaction request={.count=3,.ops={
        {DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_DELETE,10,"",0},{DB_TXN_INSERT,42,"Bo",88}}};
    uintmax_t generation=77;
    if(db_txn_apply(&live,&request,&generation)!=DB_OK)return 1;
    printf("old generation=%" PRIuMAX " ids=",old.generation);
    for(size_t i=0;i<old.app.table.count;++i)printf("%s%d",i?",":"",old.app.table.rows[i].id);
    printf("\nfresh generation=%" PRIuMAX " ids=",generation);
    for(size_t i=0;i<live.app.table.count;++i)printf("%s%d",i?",":"",live.app.table.rows[i].id);
    printf(" last_score=%d\n",live.app.table.rows[2].score);
}
```

### reference_table.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/table.c"
```

### reference_query.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/query.c"
```

### reference_persistence.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/persistence.c"
```

### reference_pager.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/pager.c"
```

### reference_index.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/index.c"
```

### reference_planner.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/planner.c"
```

### reference_recovery.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/recovery.c"
```

### reference_app.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/app.c"
```

### reference_column.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/column.c"
```

### reference_analytics.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/analytics.c"
```

### reference_operators.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/operators.c"
```

### reference_transaction.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/transaction.c"
```

**Predict before running:** Predict both generations and ordered IDs before running.

Output:

```text
old generation=0 ids=30,10,50
fresh generation=1 ids=30,50,42 last_score=88
```

The updated row keeps its index. Deleting ID10 shifts ID50 forward; the newly inserted ID42 appends. Generation counts one successful logical publication; the old copy remains generation0.

**Watch for:** Never write live rows during each operation. A later failure would otherwise expose only part of the batch. Struct assignment here is sequential, not hardware atomic.

**Check:** A successful batch contains three typed operations. Starting at generation0, which generation must it publish?

1. 3; each operation changes a row.
2. 1; exactly one complete batch succeeds.
3. 0; a generation changes only when data is saved.

<details><summary>Answer</summary>

1; exactly one complete batch succeeds.. Generation counts only complete successful logical transactions; no persistence operation is implied.

</details>

**Try:** Edit the example in Browser Linux.  In main.c change INSERT42 score88 to 89. Run edited source; old rows unchanged, fresh generation=1 ids=30,50,42 last_score=89.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)
- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/typed-transactions-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=typed-transactions-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 64.2 Discard the entire failed candidate

A failed later operation discards the complete staged candidate.

The first staged UPDATE30→91 is valid, but INSERT10 would duplicate the existing ID. Actual table operations return DbStatus; the transaction propagates the first failure and leaves live app, generation and separate success output unchanged. A nonterminated inline name rejects before passing it to table operations. Empty/oversize requests and saturated generation are rejected. DELETE ignores its unused name and score. Complete the actual learner module at [checkpoint 12](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-twelve). This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.

### main.c

```c
#include "../../projects/tinydb/transaction.h"
#include <stdio.h>
#include <inttypes.h>
static DbApp fixture(void) {
    DbApp a;db_app_init(&a);
    if(db_insert(&a.table,30,"Ada",90)!=DB_OK ||
       db_insert(&a.table,10,"Lin",80)!=DB_OK ||
       db_insert(&a.table,50,"Eve",70)!=DB_OK) { a.table.count=0; }
    return a;
}
int main(void) {
    DbApp a=fixture();DbVersionedApp live={0};
    if(db_versioned_init(&a,&live)!=DB_OK)return 1;
    DbTransaction request={.count=2,.ops={{DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_INSERT,10,"Bo",88}}};
    uintmax_t success=77;
    DbStatus status=db_txn_apply(&live,&request,&success);
    printf("duplicate=%d success=%d generation=%" PRIuMAX " score30=%d count=%zu output=%" PRIuMAX "\n",
           status==DB_DUPLICATE,status==DB_OK,live.generation,live.app.table.rows[0].score,live.app.table.count,success);
}
```

### reference_table.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/table.c"
```

### reference_query.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/query.c"
```

### reference_persistence.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/persistence.c"
```

### reference_pager.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/pager.c"
```

### reference_index.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/index.c"
```

### reference_planner.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/planner.c"
```

### reference_recovery.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/recovery.c"
```

### reference_app.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/app.c"
```

### reference_column.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/column.c"
```

### reference_analytics.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/analytics.c"
```

### reference_operators.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/operators.c"
```

### reference_transaction.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/transaction.c"
```

**Predict before running:** Predict all five fields before running.

Output:

```text
duplicate=1 success=0 generation=0 score30=90 count=3 output=77
```

The second operation rejects. The first update is still private, so score30 remains90 and output77 remains untouched. On the edited distinct ID the complete candidate succeeds.

**Complete publication or complete rejection**

| Batch | Live score30 | Generation | Success output |
| --- | --- | --- | --- |
| UPDATE then duplicate INSERT | 90 | 0 | 77 |
| UPDATE then distinct INSERT | 91 | 1 | 1 |

**Watch for:** Do not confuse a returned failure status with a partial successful update. The caller checks all pre-existing state bytes and success output on rejection.

**Check:** UPDATE30 is valid but INSERT10 is duplicate. Which live result is correct?

1. score30=91, generation=0, output=77: the first operation applies.
2. score30=90, generation=1, output=1: generation advances even on failure.
3. score30=90, generation=0, output=77: the candidate is discarded.

<details><summary>Answer</summary>

score30=90, generation=0, output=77: the candidate is discarded.. A failed batch publishes neither its candidate rows nor a success generation.

</details>

**Try:** Edit the example in Browser Linux.  Change INSERT10 to INSERT42. Expect duplicate=0 success=1 generation=1 score30=91 count=4 output=1. Explain why both staged operations now publish.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.

**Optional further reading (internet required):**

- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)
- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)
- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)

**Use the documentation (optional):** Why test generation saturation before adding one?

<details><summary>Compare your answer</summary>

The unsigned counter may wrap and repeat a logical generation. Check the maximum before addition; failure must preserve the prior complete state.

</details>

Native source: `native/examples/typed-transactions-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=typed-transactions-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 64.3 Query retained and fresh owned snapshots

A retained snapshot owns values; it is not a live view.

Use the actual copied snapshot to run [column analytics](https://snowch.github.io/c-foundry/#/chapter/columnar-aggregates) and [typed selection](https://snowch.github.io/c-foundry/#/chapter/typed-selection). The initialized live app and generation are copied together in sequential C. A retained snapshot does not refresh automatically: a new copy is needed after publication. There is no historical version reclamation or MVCC implementation here. Complete the actual learner module at [checkpoint 12](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-twelve). This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.

### main.c

```c
#include "../../projects/tinydb/transaction.h"
#include <stdio.h>
#include <inttypes.h>
static DbApp fixture(void) {
    DbApp a;db_app_init(&a);
    if(db_insert(&a.table,30,"Ada",90)!=DB_OK ||
       db_insert(&a.table,10,"Lin",80)!=DB_OK ||
       db_insert(&a.table,50,"Eve",70)!=DB_OK) { a.table.count=0; }
    return a;
}
static int query(const DbOwnedSnapshot *s) {
    DbAnalyticsResult a={0};DbSelectResult r={0};
    DbSelectSpec spec={1,100,80,100,DB_SELECT_SCORE_FIRST,DB_PLAN_AUTO,DB_COLUMN_PORTABLE};
    if(db_app_analytics(&s->app,80,100,DB_COLUMN_PORTABLE,&a)!=DB_OK ||
       db_app_select(&s->app,&spec,&r).phase!=SELECT_DONE)return 0;
    printf("generation=%" PRIuMAX " sum=%u sorted=",s->generation,a.sum);
    for(size_t i=0;i<r.rows.count;++i)printf("%s%d",i?",":"",r.rows.rows[i].id);
    puts("");return 1;
}
int main(void) {
    DbApp a=fixture();DbVersionedApp live={0};DbOwnedSnapshot old={0},fresh={0};
    if(db_versioned_init(&a,&live)!=DB_OK || db_txn_snapshot(&live,&old)!=DB_OK)return 1;
    DbTransaction request={.count=3,.ops={
        {DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_DELETE,10,"",0},{DB_TXN_INSERT,42,"Bo",88}}};
    uintmax_t generation;
    if(db_txn_apply(&live,&request,&generation)!=DB_OK || db_txn_snapshot(&live,&fresh)!=DB_OK)return 1;
    return !(query(&old)&&query(&fresh));
}
```

### reference_table.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/table.c"
```

### reference_query.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/query.c"
```

### reference_persistence.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/persistence.c"
```

### reference_pager.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/pager.c"
```

### reference_index.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/index.c"
```

### reference_planner.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/planner.c"
```

### reference_recovery.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/recovery.c"
```

### reference_app.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/app.c"
```

### reference_column.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/column.c"
```

### reference_analytics.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/analytics.c"
```

### reference_operators.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/operators.c"
```

### reference_transaction.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/transaction.c"
```

**Predict before running:** Predict old and fresh score range results.

Output:

```text
generation=0 sum=170 sorted=10,30
generation=1 sum=179 sorted=30,42
```

Both queries execute the existing learner architecture on separate copied rows. Storage order and sorted ID order differ; score range is unchanged. The old state still has Lin80; the new one has Bo88.

**Watch for:** A pointer into a mutable live table is not a snapshot. A separate owned copy protects value lifetime but does not itself synchronize concurrent copying.

**Check:** After publication, which pair of independently queryable snapshots is valid?

1. Retained generation0/sum170; fresh generation1/sum179.
2. Both generation1/sum179 because copying retains a live pointer.
3. Both generation0/sum170 because new copies cannot refresh.

<details><summary>Answer</summary>

Retained generation0/sum170; fresh generation1/sum179.. The retained copy owns old values. A fresh copy obtains the new complete rows and generation.

</details>

**Try:** Edit the example in Browser Linux.  Change initial Lin score80 to 79. Expect generation=0 sum=90 sorted=30; generation=1 sum=179 sorted=30,42.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)
- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/typed-transactions-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=typed-transactions-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Implement the portable staged transaction on your actual app.

1. Predict the original and edited reference comparisons in all three readings.
2. Implement transaction.c in the same twelve-module learner tree; no new SQL.
3. Run the independent checkpoint 12 caller and export your edited module plus full archive.

### Check your work

- Late duplicate/missing/full/invalid operation preserves all live rows and success generation.
- Retained and fresh snapshots produce the independently expected full query identities.

Audit command (checks the documented portable target, not every extension):

```sh
make project PROJECT=tinydb-transaction
```

Chapter workspace command: `make chapter CHAPTER=typed-transactions`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/typed-transactions
