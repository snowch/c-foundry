# Chapter 69: Bounded copied request coordinator

Part 11: Advanced TinyDB. Teaching baseline: C17.

Protect the actual versioned app behind an opaque POSIX owner. Admit copied values to bounded reserved response slots, one worker executes in FIFO order, separate snapshot readers query owned copies. Explicit close, drain, join and collection are not a network or durable response contract.

## Outcomes

- Use actual one-writer lifecycle and protected copied snapshot.
- Distinguish capacity of outstanding responses from queued work.
- Collect one reply by unique ticket; reserve, release and shut down safely.

## 69.1 Publish with one POSIX writer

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

## 69.2 Reserve request and response slots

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

## 69.3 Collect unique tickets and close safely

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

## Build it yourself

Build and verify the actual bounded POSIX owner.

1. Use the three reference comparisons to predict copy, full and stale outcomes.
2. Implement the opaque service in coordinator.c, retaining all twelve preceding learner files.
3. Inspect the independent condition handshake, copied replies and controlled acquisition failure tests; complete the parallel read chapter before expecting the full caller to pass.

### Check your work

- One actual writer serializes every admitted FIFO transaction, including failures.
- Full/closed/exhausted admissions and invalid collection preserve caller output; cleanup only after join and collection.

Audit command (checks the documented portable target, not every extension):

```sh
make project PROJECT=tinydb-coordinator
```

Chapter workspace command: `make chapter CHAPTER=bounded-coordinator`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/bounded-coordinator
