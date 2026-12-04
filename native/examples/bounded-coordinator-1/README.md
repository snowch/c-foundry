# Publish with one POSIX writer

Complete Linux example, ready to edit and run in the browser terminal.

## 65.1 Publish with one POSIX writer

The owner publishes under the same mutex that protects copying.

Read [condition predicates and joining](https://snowch.github.io/c-foundry/#/chapter/coordination) and [isolation](https://snowch.github.io/c-foundry/#/chapter/isolation). Create the opaque coordinator from an initialized app; copy old generation before starting. An actual worker handles the copied typed transaction; after closing and joining, take a fresh snapshot. Collect its response by ticket; query both copies using accepted analytics. Only the coordinator accesses live state. This POSIX example does not assert simultaneous execution or timing. Complete the actual learner module at [checkpoint 13](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-thirteen). This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.

### main.c

```c
#include "../../projects/tinydb/coordinator.h"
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
    DbApp a=fixture();DbCoordinator *c=NULL;DbOwnedSnapshot old={0},fresh={0};
    if(db_coordinator_create(&a,UINTMAX_MAX,&c).code!=COORD_OK ||
       db_coordinator_snapshot(c,&old).code!=COORD_OK)return 1;
    DbTransaction request={.count=3,.ops={
        {DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_DELETE,10,"",0},{DB_TXN_INSERT,42,"Bo",88}}};
    uintmax_t ticket=0;DbCoordReply reply={0};
    if(db_coordinator_offer(c,&request,&ticket).code!=COORD_OK)return 1;
    request.ops[2].score=0; /* caller mutation cannot change admitted copy */
    if(db_coordinator_start(c).code!=COORD_OK || db_coordinator_close(c).code!=COORD_OK ||
       db_coordinator_join(c).code!=COORD_OK || db_coordinator_collect(c,ticket,false,&reply).code!=COORD_OK ||
       db_coordinator_snapshot(c,&fresh).code!=COORD_OK)return 1;
    DbAnalyticsResult x={0},y={0};
    if(db_app_analytics(&old.app,80,100,DB_COLUMN_AUTO,&x)!=DB_OK ||
       db_app_analytics(&fresh.app,80,100,DB_COLUMN_AUTO,&y)!=DB_OK)return 1;
    printf("ticket=%" PRIuMAX " success=%d old=%" PRIuMAX "/%u fresh=%" PRIuMAX "/%u\n",
           reply.ticket,reply.status==DB_OK,old.generation,x.sum,fresh.generation,y.sum);
    return db_coordinator_destroy(&c).code!=COORD_OK;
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

### reference_coordinator.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/coordinator.c"
```

**Predict before running:** Predict old and fresh results including the caller overwrite.

Output:

```text
ticket=1 success=1 old=0/170 fresh=1/179
```

The coordinator has copied the submitted transaction before the caller overwrites its own score. The writer drains; reply ticket matches admission and generation matches publication. The old copy remains queryable independently.

**Watch for:** Do not pass a borrowed request or live row pointer to the worker. Closing admission and joining are separate; join must not hold the mutex a worker needs.

**Check:** After admitting INSERT42/88, the caller changes its local value to 0. What does the worker insert?

1. 0, because submission retains a pointer.
2. 88, because the complete request was copied at admission.
3. Either score, because scheduling decides the request value.

<details><summary>Answer</summary>

88, because the complete request was copied at admission.. Copy at admission defines the worker-owned request independently of later caller changes.

</details>

**Try:** Edit the example in Browser Linux.  Change the admitted INSERT42 score88 to 89, leaving the later caller overwrite to 0. Expect old=0/170 fresh=1/180; ticket=1 success=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

Native source: `native/examples/bounded-coordinator-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=bounded-coordinator-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

