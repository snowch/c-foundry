# Query retained and fresh owned snapshots

Complete Linux example, ready to edit and run in the browser terminal.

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

