# Chapter 45: Locks and coordination

Part 8: Concurrency in C. Teaching baseline: C17.

Learn a minimal condition-variable handoff before a bounded queue. Check predicates under one mutex, wait and reacquire before rechecking, then deliberately close and drain the queue. Use a consistent lock order without executing a deadlock. The examples use native POSIX synchronization.

## Outcomes

- Wait in predicate loops and recheck after waking.
- Apply backpressure without losing FIFO data.
- Adopt a consistent lock order and an explicit fairness policy.

## 45.1 Mutexes and condition variables

Start with one item and one condition variable instead of a full queue. The protected ready flag, not a notification itself, says when the item is available.

The worker holds gate and checks ready in a while loop. When false, it sets waiting under the same lock, broadcasts changed to release main's handshake wait, then pthread_cond_wait atomically releases gate while waiting and reacquires it before returning. main waits for waiting to become true; because main must acquire gate, the worker has entered its wait before main can publish payload=21 and ready=true. main signals and unlocks, the worker rechecks ready under gate and computes result=42. A wake alone cannot replace either predicate. Successful join orders the result read and permits destruction. In [the Part 8 logging exercise](https://snowch.github.io/c-foundry/#/reference/manual-attributes), the same ownership rule applies to a different invariant: a shared log record consists of prefix, message and newline, so every writer holds the same mutex across all three calls. The mutex controls interleaving, not whether a write succeeds or is durable. The reader inspects the log only after joining both writers.

### Mutual exclusion protects a complete critical section

Every participating access must follow the same locking contract.

Thread A locks mutex m, reads and updates shared state, then unlocks m. Thread B must acquire that same mutex before accessing the protected state. If A holds m, B waits to acquire it. The mutex must cover the complete invariant-changing operation, not just one convenient line.

Mutual exclusion requires all relevant accesses to use the protocol. Unsynchronized ordinary C data races have undefined behavior.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

pthread_mutex_t gate = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t changed = PTHREAD_COND_INITIALIZER;
bool waiting, ready;
int payload, result;

void *consume_one(void *unused) {
    (void)unused;
    CHECK(pthread_mutex_lock(&gate));
    while (!ready) {
        waiting = true;
        CHECK(pthread_cond_broadcast(&changed));
        CHECK(pthread_cond_wait(&changed, &gate));
    }
    result = payload * 2;
    CHECK(pthread_mutex_unlock(&gate));
    return NULL;
}

int main(void) {
    pthread_t consumer;
    CHECK(pthread_create(&consumer, NULL, consume_one, NULL));
    CHECK(pthread_mutex_lock(&gate));
    while (!waiting) CHECK(pthread_cond_wait(&changed, &gate));
    payload = 21;
    ready = true;
    CHECK(pthread_cond_signal(&changed));
    CHECK(pthread_mutex_unlock(&gate));
    CHECK(pthread_join(consumer, NULL));
    printf("wait_entered=%d result=%d\n", waiting, result);
    CHECK(pthread_cond_destroy(&changed));
    CHECK(pthread_mutex_destroy(&gate));
    return 0;
}
```

**Predict before running:** Repeat the publication example in your head with payload 9. Predict the result after ready becomes true under the lock. If changed signals while ready is still false, what must the worker do?

Output:

```text
wait_entered=1 result=42
```

waiting is a small demonstration handshake, separate from the ready predicate that protects the actual payload. Both threads use while, not if, because a wait may return without the predicate becoming true. The output proves the worker entered the waiting path and computed the supplied result; it does not measure wait time, wake count or fairness.

**One permitted handoff; ordering constraints, not a scheduler trace**

| Stage | Consumer | main |
| --- | --- | --- |
| Initial | ready=false, holds gate | waiting=false |
| Handshake | waiting=true; enters wait and releases gate | acquires gate, observes waiting |
| Publication | may wake, reacquires gate | payload=21; ready=true; signal; unlock |
| Completion | rechecks ready; result=42; returns | joins; reads result |

**Watch for:** Do not hold the mutex and busy-wait for a flag that another thread needs that mutex to change. Do not rely on a notification as a stored item. A nonzero pthread result terminates this small demonstration process; a production owner needs cleanup and cancellation policies.

**Check:** A consumer wakes, reacquires gate, and sees ready is false. The producer has not published payload 9. What is correct?

1. Double the current payload and publish 18
2. Assume a signal means the predicate is true
3. Wait again in the while loop; only consume after ready is true

<details><summary>Answer</summary>

Wait again in the while loop; only consume after ready is true. A wakeup is not publication. The worker rechecks the protected predicate while holding gate. Once payload 9 and ready are published and observed, the result is 18; no schedule is inferred.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux select native/examples/coordination-1/main.c. Change payload = 21 to payload = 12; run edited source: wait_entered=1 result=24. Keep both while loops and all synchronization. Explain why the ready flag, not waiting, permits the worker to consume.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

**Use the documentation (optional):** Why should a condition-variable wait be inside a loop that rechecks a predicate?

<details><summary>Compare your answer</summary>

A wakeup does not establish that the desired state currently holds. Recheck the shared predicate while holding the associated mutex; the wait releases and reacquires that mutex.

</details>

Native source: `native/examples/coordination-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=coordination-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 45.2 Producer–consumer queues

Add a bounded ring queue now that the single item handoff is understood. A producer may wait for space; a consumer may wait for an item. Closing changes both predicates.

queue.h defines the four slots, live head/count, closed flag, mutex and two conditions. queue.c contains the actual enqueue, dequeue, close and lifetime operations. Under lock, offer waits while full and open, rejects every closed queue, and signals ready after adding. take waits while empty and open, returns false without writing output if empty and closed, otherwise removes the head and signals space. Close marks closed and broadcasts both conditions even if close is repeated. Already queued items remain available. Initialize before use and destroy after all users join. main.c uses one producer and one consumer, checks every actual received ID against 1 through 8, not merely count and sum. A separate closed-nonempty fixture tests rejection, draining, and output retention. Compare the NUMA placement model below: the same queue contract can be correct with different modeled page homes and remote access counts; actual placement is not observed by this C program.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include "queue.h"
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

enum { WORK_ITEMS = 8 };
typedef struct {
    WorkQueue *queue;
    int ids[WORK_ITEMS];
    size_t count;
    long sum;
} Work;

void *produce(void *arg) {
    Work *w = arg;
    for (int i = 1; i <= WORK_ITEMS; ++i)
        if (!offer_work(w->queue, i)) return NULL;
    close_work(w->queue);
    return NULL;
}
void *consume(void *arg) {
    Work *w = arg;
    int value;
    while (take_work(w->queue, &value)) {
        if (w->count == WORK_ITEMS) exit(1);
        w->ids[w->count++] = value;
        w->sum += value;
    }
    return NULL;
}
int main(void) {
    WorkQueue q; init_work(&q);
    Work work = {.queue = &q};
    pthread_t producer, consumer;
    CHECK(pthread_create(&consumer, NULL, consume, &work));
    CHECK(pthread_create(&producer, NULL, produce, &work));
    CHECK(pthread_join(producer, NULL));
    CHECK(pthread_join(consumer, NULL));
    bool fifo = work.count == WORK_ITEMS;
    printf("ids=");
    for (size_t i = 0; i < work.count; ++i) {
        printf("%s%d", i ? "," : "", work.ids[i]);
        if (work.ids[i] != (int)i + 1) fifo = false;
    }
    printf("\ncapacity=%d received=%zu fifo=%d sum=%ld\n", WORK_CAP, work.count, fifo, work.sum);
    destroy_work(&q);

    init_work(&q);
    if (!offer_work(&q, 11)) return 1;
    close_work(&q); close_work(&q);
    bool rejected = !offer_work(&q, 22);
    int out = 77;
    bool drained = take_work(&q, &out) && out == 11;
    out = 77;
    bool empty_preserved = !take_work(&q, &out) && out == 77;
    printf("closed_offer_rejected=%d drained=%d empty_preserved=%d\n", rejected, drained, empty_preserved);
    destroy_work(&q);
    return 0;
}
```

### queue.h

```c
#ifndef CF_WORK_QUEUE_H
#define CF_WORK_QUEUE_H
#include <pthread.h>
#include <stdbool.h>
#include <stddef.h>

enum { WORK_CAP = 4 };
_Static_assert(WORK_CAP > 0, "queue capacity must be positive");
typedef struct {
    int data[WORK_CAP];
    size_t head, count;
    bool closed;
    pthread_mutex_t lock;
    pthread_cond_t ready, space;
} WorkQueue;

void init_work(WorkQueue *q);
bool offer_work(WorkQueue *q, int value);
bool take_work(WorkQueue *q, int *out);
void close_work(WorkQueue *q);
void destroy_work(WorkQueue *q);
#endif
```

### queue.c

```c
#include "queue.h"
#include <stdio.h>
#include <stdlib.h>
#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

void init_work(WorkQueue *q) {
    q->head = q->count = 0; q->closed = false;
    CHECK(pthread_mutex_init(&q->lock, NULL));
    CHECK(pthread_cond_init(&q->ready, NULL));
    CHECK(pthread_cond_init(&q->space, NULL));
}
bool offer_work(WorkQueue *q, int value) {
    CHECK(pthread_mutex_lock(&q->lock));
    while (q->count == WORK_CAP && !q->closed)
        CHECK(pthread_cond_wait(&q->space, &q->lock));
    if (q->closed) {
        CHECK(pthread_mutex_unlock(&q->lock));
        return false;
    }
    q->data[(q->head + q->count) % WORK_CAP] = value;
    ++q->count;
    CHECK(pthread_cond_signal(&q->ready));
    CHECK(pthread_mutex_unlock(&q->lock));
    return true;
}
bool take_work(WorkQueue *q, int *out) {
    CHECK(pthread_mutex_lock(&q->lock));
    while (!q->count && !q->closed)
        CHECK(pthread_cond_wait(&q->ready, &q->lock));
    if (!q->count) {
        CHECK(pthread_mutex_unlock(&q->lock));
        return false;
    }
    *out = q->data[q->head];
    q->head = (q->head + 1) % WORK_CAP;
    --q->count;
    CHECK(pthread_cond_signal(&q->space));
    CHECK(pthread_mutex_unlock(&q->lock));
    return true;
}
void close_work(WorkQueue *q) {
    CHECK(pthread_mutex_lock(&q->lock));
    q->closed = true;
    CHECK(pthread_cond_broadcast(&q->ready));
    CHECK(pthread_cond_broadcast(&q->space));
    CHECK(pthread_mutex_unlock(&q->lock));
}
void destroy_work(WorkQueue *q) {
    CHECK(pthread_cond_destroy(&q->ready));
    CHECK(pthread_cond_destroy(&q->space));
    CHECK(pthread_mutex_destroy(&q->lock));
}
```

**Predict before running:** Imagine a closed queue with two admitted items 6 and 9 and output initialized to 77. Predict the first two successful takes and a third take after resetting output to 77. Does close discard items?

Output:

```text
ids=1,2,3,4,5,6,7,8
capacity=4 received=8 fifo=1 sum=36
closed_offer_rejected=1 drained=1 empty_preserved=1
```

The producer admits eight values in order and closes. The consumer records each value until closed-and-empty. Main joins both, prints all eight IDs and verifies FIFO, then tests an independently initialized one-item queue: close twice, reject another offer, drain 11 and reject an empty take while retaining 77. Whether either thread had to wait in the first run depends on scheduling.

### Choose a queue action from the protected state

Why may a wakeup return to waiting, or finish without an item?

Queue state, offer_work, take_work. Open empty: admit item and signal ready; wait on ready, reacquire, recheck. Open with items and space: admit and signal ready; take head and signal space. Open full: wait on space, reacquire, recheck; take head and signal space. Closed nonempty: reject offer; take head and signal space. Closed empty: reject offer; return false and preserve output. close_work broadcasts both conditions.

A wait releases the queue mutex and reacquires it before returning. A notification is not an item or free slot. close_work marks closed and broadcasts both conditions. Only ready and space while open can require a wait. This is a state model, not a scheduling trace.

**Watch for:** A notification may arrive before a waiter begins or may wake a thread whose predicate is still false. The state under lock is the source of truth. Equal count and sum alone do not prove all IDs arrived once and in order. The queue itself is not a starvation or cancellation guarantee.

**Check:** A queue closes with admitted items 6 then 9. Which sequence follows its take contract?

1. Take 6 then 9; empty closed take fails and preserves 77
2. All takes fail immediately on close
3. Take 9 then 6; empty closed take writes zero

<details><summary>Answer</summary>

Take 6 then 9; empty closed take fails and preserves 77. Close prevents new offers but does not discard admitted items. The consumer drains FIFO, then closed-and-empty returns false without changing its caller output. The result does not reveal wait counts or fairness.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux select native/examples/coordination-2/queue.h, change WORK_CAP = 4 to 3 and run edited source. Expect capacity=3, the same ordered IDs, fifo=1, sum=36, and all shutdown flags 1. Try capacity=1 separately; don't use zero capacity. Explain why a full open queue waits and a closed full queue rejects.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/coordination-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=coordination-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 45.3 Lock ordering, deadlocks, and starvation

Lock ordering prevents circular wait when every path follows the same global order. It does not by itself guarantee fairness or eliminate every blocking failure.

Every worker acquires first_lock, then second_lock, and releases in reverse order. The shared counter is accessed by workers under both locks and by main after all joins. Establish a global ordering of locks; a separate conceptual opposite-order cycle explains why inconsistent order can deadlock, but the program never executes it. Avoid holding a database lock while waiting for queue space or external callbacks that might need that lock. Mutex ordering is not a fairness guarantee.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

pthread_mutex_t first_lock = PTHREAD_MUTEX_INITIALIZER;
pthread_mutex_t second_lock = PTHREAD_MUTEX_INITIALIZER;
unsigned completed_work;

void *ordered_locks(void *unused) {
    (void)unused;
    CHECK(pthread_mutex_lock(&first_lock));
    CHECK(pthread_mutex_lock(&second_lock));
    ++completed_work;
    CHECK(pthread_mutex_unlock(&second_lock));
    CHECK(pthread_mutex_unlock(&first_lock));
    return NULL;
}

int main(void) {
    enum { WORKERS = 2 };
    pthread_t workers[WORKERS];
    for (int i = 0; i < WORKERS; ++i)
        CHECK(pthread_create(&workers[i], NULL, ordered_locks, NULL));
    for (int i = 0; i < WORKERS; ++i)
        CHECK(pthread_join(workers[i], NULL));
    printf("completed=%u\n", completed_work);
    CHECK(pthread_mutex_destroy(&first_lock));
    CHECK(pthread_mutex_destroy(&second_lock));
    return 0;
}
```

Output:

```text
completed=2
```

Both workers finish using the same order; the joined count is 2. A finite successful run verifies completion of those workers, not deadlock-freedom for an arbitrary program or starvation freedom.

### Consistent order prevents this lock cycle

What cycle would opposite lock orders permit?

What cycle would opposite lock orders permit? Unchanged starter: both workers use the same order. lock first_lock; lock second_lock; complete work; unlock second_lock, then first_lock; Counterexample only: opposite orders. Nodes: Thread A, L, Thread B, R. Connections: L leads to Thread A (held by); Thread A leads to R (waits for); R leads to Thread B (held by); Thread B leads to L (waits for). Each thread holds one lock while waiting for the other.. The starter completes with completed=2. The opposite-order cycle is a separate illustration, not an observed deadlock. Lock ordering does not guarantee fairness.

The starter completes with completed=2. The opposite-order cycle is a separate illustration, not an observed deadlock. Lock ordering does not guarantee fairness. Illustration of the supplied example; edits do not update this picture.

**Watch for:** Do not demonstrate deadlock by hanging the course runner; model the wait-for cycle or use a bounded diagnostic test.

**Check:** Does a global lock order guarantee fairness?

1. No
2. Yes

<details><summary>Answer</summary>

No. It addresses circular wait, not every scheduling policy.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux select native/examples/coordination-3/main.c, change WORKERS = 2 to 3. Keep the same acquisition and release order. Run edited source: completed=3. The opposite-order cycle is a model only; do not execute it.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/coordination-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=coordination-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Verify an actual waiting handoff, full FIFO identity and close/drain behavior before designing lock ordering.

1. Run the minimal coordination-1 handoff and edit the payload; explain both predicates and the mutex release/reacquire dependency.
2. Run coordination-2, compare all eight IDs and all three shutdown flags; change queue.h capacity to 3 and then 1. Restore each draft after testing.
3. Run coordination-3 with three workers. Draw a lock-order graph for your database: add A → B only when a path holds A while acquiring B; reject cycles without attempting to execute them.
4. Run python3 tools/check_coordination.py --compiler gcc in Browser Linux. Read native/coordination-checks/README.md and waits.c: the test-only observer records actual condition-wait entry and checks close and predicate satisfaction at capacities 4, 3 and 1. Repeat with --compiler clang when available.
5. Choose Open Browser Linux and run make check-examples PART=8. Repeat with CC=clang if available.

### Check your work

- The waiting path precedes publication; the worker loops on the ready predicate.
- Every admitted ID is received exactly once and in FIFO admission order in this one-producer fixture; closed offers fail and closed-empty take preserves output.
- All accesses use the same lock protocol, no synchronization object is destroyed with live users, and a successful finite run does not establish fairness.
- The controlled test exercises waiting producer and consumer paths with a real POSIX wait, plus exact draining and preserved output. No sleep or assumed scheduling order is required.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=8
```

Chapter workspace command: `make chapter CHAPTER=coordination`.

Generated from dist/part8.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/coordination
