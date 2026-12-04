# Stage ordered typed operations

Complete Linux example, ready to edit and run in the browser terminal.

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

