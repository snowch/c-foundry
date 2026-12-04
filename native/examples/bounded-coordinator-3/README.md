# Collect unique tickets and close safely

Complete Linux example, ready to edit and run in the browser terminal.

## 65.3 Collect unique tickets and close safely

A collected response frees storage, not its ticket identity.

Each unique ticket is monotonic and distinct from successful database generation. The service has an explicit ticket limit for a small exhaustion exercise; usual bound UINTMAX_MAX. Waiting collection uses a condition predicate and requires a started worker. A consumed ticket must not match another reply even if its slot is reused. Close then join, and destroy only after all reserved replies are collected. Complete the actual learner module at [checkpoint 13](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-thirteen). This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.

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
    const uintmax_t limit=2;
    if(db_coordinator_create(&a,limit,&c).code!=COORD_OK || db_coordinator_start(c).code!=COORD_OK)return 1;
    DbTransaction request={.count=1,.ops={{DB_TXN_UPDATE,30,"Ada",91}}};
    size_t admitted=0,exhausted=0;DbCoordReply reply={0};
    for(size_t i=0;i<3;++i) {
        uintmax_t ticket=77;DbCoordStatus s=db_coordinator_offer(c,&request,&ticket);
        if(s.code==COORD_EXHAUSTED && ticket==77){++exhausted;continue;}
        if(s.code!=COORD_OK || db_coordinator_collect(c,ticket,true,&reply).code!=COORD_OK)return 1;
        ++admitted;
    }
    DbCoordReply old={99,77,DB_FULL};
    int stale=db_coordinator_collect(c,1,false,&old).code==COORD_NOT_FOUND && old.ticket==99;
    if(db_coordinator_close(c).code!=COORD_OK || db_coordinator_join(c).code!=COORD_OK)return 1;
    printf("admitted=%zu exhausted=%zu stale_rejected=%d generation=%" PRIuMAX "\n",admitted,exhausted,stale,reply.generation);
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

**Predict before running:** Predict which attempt exhausts the limit and whether ticket1 can be collected again.

Output:

```text
admitted=2 exhausted=1 stale_rejected=1 generation=2
```

Two slots are reused after collection, but the third ticket cannot be issued under limit2. A second lookup of ticket1 leaves its sentinel reply untouched. The worker waits when no work remains until close.

**Watch for:** A stale handle must never consume a new reply. A failed join does not guarantee termination; do not free possible live context. No scheduler or wall-clock claim.

**Check:** Ticket 1 was collected; ticket 2 reused the slot. What should collect(1) return?

1. NOT_FOUND without changing the output.
2. Ticket 2’s reply, because it occupies the same slot.
3. PENDING until ticket 1 is issued again.

<details><summary>Answer</summary>

NOT_FOUND without changing the output.. Slot reuse is separate from monotonically issued ticket identity. Old tickets are never reissued.

</details>

**Try:** Edit the example in Browser Linux.  Change limit=2 to limit=3. Expect admitted=3 exhausted=0 stale_rejected=1 generation=3.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

**Use the documentation (optional):** Why must a waiting collector recheck the ticket and reply state under the mutex?

<details><summary>Compare your answer</summary>

Wakeup is not ownership of a particular reply. Other collectors may consume it, and the predicate must be checked again before copying or recycling storage.

</details>

Native source: `native/examples/bounded-coordinator-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=bounded-coordinator-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

