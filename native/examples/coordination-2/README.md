# Producer–consumer queues

Complete Linux example, ready to edit and run in the browser terminal.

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

