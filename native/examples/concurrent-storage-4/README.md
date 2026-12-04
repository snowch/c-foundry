# Shutdown, cancellation, and concurrency testing

Complete Linux example, ready to edit and run in the browser terminal.

## 41.4 Shutdown, cancellation, and concurrency testing

Shutdown must wake blocked participants and decide what happens to already accepted work. Cooperative closure is easier to reason about than abrupt cancellation.

Each independently initialized run starts a producer and consumer. The producer copies eight IDs, closes twice, and returns. The consumer drains accepted IDs until closed-and-empty. main waits for both joins, verifies every ID in order and the count and total, then checks that further offers reject and empty takes preserve output. Only then does it destroy synchronization objects. The actual blocked wait/close behavior is separately tested by tools/check_coordination.py at capacities 4,3,1. This fixture teaches cooperative closure, not asynchronous cancellation; a cancelled thread needs separately designed cleanup/ownership rules. [Read the optional ThreadSanitizer note](https://snowch.github.io/c-foundry/#/tools/threadsanitizer) for detector scope and limitations. Distinguish rejected execution (the worker can report an error and release its request) from worker/infrastructure failure. The CHECK macro exits the demonstration process on a nonzero pthread result; it does not implement recoverable shutdown. A recoverable coordinator must detect the failure, close and broadcast to wake blocked participants, join all remaining users, account for each queued and in-flight request, and either produce an explicit failure reply and release it or transfer it to a new safe owner. No owner should release an already transferred object. That policy and asynchronous cancellation are not implemented here. In the owner-log experiment, main joins both producers, closes the queue, then joins the owner before reading its table, replies or stream, checking I/O and destroying the queue. Thread safety is not async-signal safety: do not run this formatting/logging sequence or mutex operations in an asynchronous signal handler. A stream log is not a transaction log or a durable commit; transaction isolation needs a separate application protocol (introduced in [Chapter 53, transaction ownership](https://snowch.github.io/c-foundry/#/chapter/multi-client/2)).

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include "queue.h"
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
    long total;
} Run;
void *produce(void *arg) {
    Run *run = arg;
    for (int i = 1; i <= WORK_ITEMS; ++i)
        if (!offer_work(run->queue, i)) return NULL;
    close_work(run->queue);
    close_work(run->queue);
    return NULL;
}
void *consume(void *arg) {
    Run *run = arg;
    int value;
    while (take_work(run->queue, &value)) {
        if (run->count == WORK_ITEMS) exit(1);
        run->ids[run->count++] = value;
        run->total += value;
    }
    return NULL;
}
bool cycle(void) {
    WorkQueue q; init_work(&q);
    Run run = {.queue = &q};
    pthread_t a, b;
    CHECK(pthread_create(&b, NULL, consume, &run));
    CHECK(pthread_create(&a, NULL, produce, &run));
    CHECK(pthread_join(a, NULL));
    CHECK(pthread_join(b, NULL));
    bool ok = run.count == WORK_ITEMS && run.total == 36;
    for (size_t i = 0; i < run.count; ++i)
        if (run.ids[i] != (int)i + 1) ok = false;
    int out = 77;
    if (offer_work(&q, 99) || take_work(&q, &out) || out != 77) ok = false;
    destroy_work(&q);
    return ok;
}
int main(void) {
    unsigned cycles = 20;
    for (unsigned run = 0; run < cycles; ++run)
        if (!cycle()) return 1;
    printf("%u start-drain-join cycles passed\n", cycles);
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

Output:

```text
20 start-drain-join cycles passed
```

Twenty independent finite runs check exact FIFO IDs 1 through 8, total 36, closed rejection, empty preservation and completed joins. The lifecycle model orders dependencies: main may begin joining earlier, but both joins must return before destruction. No sleeps or observed schedule assumptions.

### Destroy synchronization objects only after joins

What must finish between closing the queue and destroying its locks?

The producer closes twice after offering eight items. Close sets closed, rejects new offers and broadcasts ready and space. Consumer drains all admitted IDs, then closed-empty ends its loop. Both joins return before main checks exact IDs, total 36, rejected offer and preserved empty output, then destroys conditions and mutex. Twenty independent cycles do not establish all schedules.

This diagram orders logical milestones, not calls in scheduler time. Actual blocked waits are tested separately; twenty cycles do not establish fairness or cancellation safety.

**Watch for:** pthread_cancel can require cleanup handlers for held resources; it is not a drop-in replacement for this cooperative close protocol.

**Check:** When may synchronization objects be destroyed?

1. As soon as close sets a flag
2. After every accessing worker has finished

<details><summary>Answer</summary>

After every accessing worker has finished. A woken or draining worker may still need the lock and conditions.

</details>

**Try:** Edit the example in Browser Linux.  Save a copy of your current draft before restoring or editing, and paste it back when finished. Change unsigned cycles = 20 to 25. Run edited source; expect 25 start-drain-join cycles passed, with the per-cycle checks unchanged. Run python3 tools/check_coordination.py --compiler gcc in Browser Linux for the actual waiting close and wakeup cases. Explain why repeated passing runs are not a starvation or cancellation guarantee.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.
- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

**Use the documentation (optional):** What must remain valid until workers have finished using the queue and shared state?

<details><summary>Compare your answer</summary>

The shared objects, synchronization primitives, and storage they access. Signal shutdown, let workers finish, join them, then destroy or free resources according to the API contracts.

</details>

Native source: `native/examples/concurrent-storage-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=concurrent-storage-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

