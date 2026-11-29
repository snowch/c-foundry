# A single writer processing requests

Complete Linux example, ready to edit and run in the browser terminal.

## 38.3 A single writer processing requests

Give one writer exclusive ownership of in-memory state. A queued request is not an executed request; a copied result or error acknowledges what the writer actually did.

The producer queues copied IDs 1 through 8, then closes. The sole writer reads an ID, applies its numeric delta only if accepted by this teaching policy, and writes a copied Ack with ID, status and state after the request. Only the writer modifies state and replies; main reads them after both joins. The actual first run applies all eight; the second deliberately rejects ID 3 after admission, leaves state unchanged at that point and continues. Both runs produce one reply per admitted ID; main checks each ID, status and running result against separate expectations. There is no pointer to mutable state handed back, live response channel or durable acknowledgement. To bridge to a real table, revisit the [Chapter 22 independent table workshop](https://snowch.github.io/c-foundry/#/chapter/tables/practice) and native/examples/tables-5.c. Its supplied table contract checks insert, duplicate rejection, score update and deletion; the chapter workshop asks you to wrap actual operation statuses in copied request-ID replies. This is a learner extension, not already implemented in the aggregate starter.

### A bounded queue separates admission from execution

A single writer can own database mutations while callers submit work.

Producers submit requests to a queue with a fixed capacity. The single writer removes requests and performs database mutations. When the queue is full, the admission policy must block, reject, or otherwise apply a documented form of backpressure. Queue synchronization alone does not define transaction isolation or durable acknowledgement.

The capacity policy and acknowledgement point must be explicit parts of the interface.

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
typedef struct { int id; bool ok; long after; } Ack;
typedef struct {
    WorkQueue *queue;
    int reject_id;
    Ack replies[WORK_ITEMS];
    size_t count;
    long state;
} Service;

void *submit(void *arg) {
    Service *s = arg;
    for (int id = 1; id <= WORK_ITEMS; ++id)
        if (!offer_work(s->queue, id)) return NULL;
    close_work(s->queue);
    return NULL;
}
void *writer(void *arg) {
    Service *s = arg;
    int id;
    while (take_work(s->queue, &id)) {
        if (s->count == WORK_ITEMS) exit(1);
        bool ok = id >= 1 && id <= WORK_ITEMS && id != s->reject_id;
        if (ok) s->state += id;
        s->replies[s->count++] = (Ack){id, ok, s->state};
    }
    return NULL;
}
void run_service(int reject_id) {
    WorkQueue q; init_work(&q);
    Service s = {.queue = &q, .reject_id = reject_id};
    pthread_t producer, owner;
    CHECK(pthread_create(&owner, NULL, writer, &s));
    CHECK(pthread_create(&producer, NULL, submit, &s));
    CHECK(pthread_join(producer, NULL));
    CHECK(pthread_join(owner, NULL));

    size_t applied = 0; long expected = 0;
    bool complete = s.count == WORK_ITEMS;
    printf("acks=");
    for (size_t i = 0; i < s.count; ++i) {
        int want_id = (int)i + 1;
        bool want_ok = want_id != reject_id;
        if (want_ok) expected += want_id;
        Ack ack = s.replies[i];
        complete = complete && ack.id == want_id && ack.ok == want_ok && ack.after == expected;
        if (ack.ok) ++applied;
        printf("%s%d:%s:%ld", i ? "," : "", ack.id, ack.ok ? "ok" : "reject", ack.after);
    }
    printf("\nreject_id=%d writer_state=%ld processed=%zu applied=%zu ack_ok=%d\n",
           reject_id, s.state, s.count, applied, complete && s.state == expected);
    destroy_work(&q);
}
int main(void) {
    run_service(0);
    run_service(3);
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
acks=1:ok:1,2:ok:3,3:ok:6,4:ok:10,5:ok:15,6:ok:21,7:ok:28,8:ok:36
reject_id=0 writer_state=36 processed=8 applied=8 ack_ok=1
acks=1:ok:1,2:ok:3,3:reject:3,4:ok:7,5:ok:12,6:ok:18,7:ok:25,8:ok:33
reject_id=3 writer_state=33 processed=8 applied=7 ack_ok=1
```

The first run reaches 36. In the second run, ID 3 is admitted and processed but not applied: its reply is 3:reject:3. The next request applies 4 to reach 7; the final state is 33 and applied is 7. A response after execution is different from successful queue admission or storage synchronization.

**Selected actual replies in the run that rejects ID 3**

| ID | Execution status | State after |
| --- | --- | --- |
| 2 | ok | 3 |
| 3 | reject | 3 |
| 4 | ok | 7 |
| 8 | ok | 33 |

**Watch for:** Single-writer ownership simplifies mutation ordering, but concurrent readers need copied results or an explicit synchronization protocol. Acknowledgement durability requires the log and publication policy, not just a queue or a successful join.

**Check:** Which event distinguishes admission from executed success?

1. An actual reply containing the request ID and writer's execution status
2. A producer's successful offer alone

<details><summary>Answer</summary>

An actual reply containing the request ID and writer's execution status. The writer can reject a request after it is admitted; inspect ID and execution status. The example acknowledges in-memory processing only.

</details>

**Try:** Edit the example in Browser Linux.  Change WORK_ITEMS = 8 to 6 in main.c. Run edited source: all six IDs receive replies; reject_id=0 ends at 21, processed=6 applied=6; reject_id=3 ends at 18, processed=6 applied=5; ack_ok=1 for both. Find the rejected reply and unchanged state.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.
- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/concurrent-storage-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=concurrent-storage-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

