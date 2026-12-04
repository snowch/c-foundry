# Reserve request and response slots

Complete Linux example, ready to edit and run in the browser terminal.

## 65.2 Reserve request and response slots

Bound outstanding requests plus uncollected replies, not merely queued work.

The actual service reserves one slot for a copied request and its future reply. Before starting the worker, try five admissions. With four slots the fifth is FULL; each accepted ticket is unique. Start, close and join drain all accepted work, then collect replies. This deterministic pre-start fill avoids assuming a thread will not run quickly. Even completed replies occupy capacity until collected. Try-offer does not wait for capacity, although mutex acquisition may block. Complete the actual learner module at [checkpoint 13](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-thirteen). This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.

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
    DbApp a=fixture();DbCoordinator *c=NULL;
    if(db_coordinator_create(&a,UINTMAX_MAX,&c).code!=COORD_OK)return 1;
    const size_t offers=5;
    uintmax_t tickets[4]={0};size_t admitted=0,full=0;
    DbTransaction request={.count=1,.ops={{DB_TXN_UPDATE,30,"Ada",91}}};
    for(size_t i=0;i<offers;++i) {
        uintmax_t ticket=77;
        DbCoordStatus s=db_coordinator_offer(c,&request,&ticket);
        if(s.code==COORD_OK)tickets[admitted++]=ticket;
        else if(s.code==COORD_FULL && ticket==77)++full;else return 1;
    }
    if(db_coordinator_start(c).code!=COORD_OK || db_coordinator_close(c).code!=COORD_OK ||
       db_coordinator_join(c).code!=COORD_OK)return 1;
    DbCoordReply reply={0};
    for(size_t i=0;i<admitted;++i)
        if(db_coordinator_collect(c,tickets[i],false,&reply).code!=COORD_OK || reply.status!=DB_OK)return 1;
    printf("admitted=%zu full=%zu final_generation=%" PRIuMAX "\n",admitted,full,reply.generation);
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

**Predict before running:** Predict admission count and final generation before start.

Output:

```text
admitted=4 full=1 final_generation=4
```

Four copied requests publish four generations even though each applies the same valid score. The rejected fifth has no ticket or state effect. Completed replies are collected after close and join.

**Watch for:** Do not decrement reserved capacity merely when the worker dequeues an item. That would allow outstanding results to be overwritten.

**Check:** With four reserved slots, three completed replies uncollected and one newly queued request, what happens to another offer?

1. It is accepted because only one request is queued.
2. It replaces the oldest completed reply.
3. It returns FULL until a response slot is collected.

<details><summary>Answer</summary>

It returns FULL until a response slot is collected.. Capacity reserves both pending work and completed uncollected replies, totalling four.

</details>

**Try:** Edit the example in Browser Linux.  Change offers=5 to offers=3. Expect admitted=3 full=0 final_generation=3.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

Native source: `native/examples/bounded-coordinator-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=bounded-coordinator-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

