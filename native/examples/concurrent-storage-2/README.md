# A bounded work queue

Complete Linux example, ready to edit and run in the browser terminal.

## 48.2 A bounded work queue

A queue owns its copied slots, not every object a caller might refer to. Separate the caller's value, the admitted value, and a rejection status.

This focused admission fixture uses the exact Coordination chapter queue implementation (queue.c and queue.h). offer_work copies the int into the bounded ring under its lock. The caller changes its own object from 7 to 9, but the first queued value remains 7. The remaining three slots receive 1,2,3. The full queue is closed before attempting another offer, so that offer rejects rather than blocking; the caller keeps 9. Closed admission does not discard queued values. All four are drained; a further empty take preserves 77. This fixture is single-threaded to isolate ownership; Coordination's actual condition-wait tests separately exercise blocked admissions and wakeups. The integer carries no allocated resource. For a separate actual heap-ownership exercise, run python3 tools/check_owned_requests.py --compiler gcc in Browser Linux and inspect native/owned-requests/owned.c. It moves a caller's owning pointer into a slot only on successful admission, clears it, and moves it to an empty worker owner on dequeue. Full or closed rejection leaves the caller as owner; copying a pointer is not cloning its target. Execution returns a copied reply; even a rejected execution releases its request. The serialized fixture drains accepted requests, releases the closed-rejected caller object and checks one release per ID. If a queued integer identifies a request in a separate array, the queue has copied just the index. The associated row and request ID must remain live and immutable until the owner has executed them. In lesson 3 two producers each submit two indices; the owner writes a separate copied reply for every executed request. Admission does not establish execution or log success.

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

int main(void) {
    WorkQueue q; init_work(&q);
    int caller = 7;
    if (!offer_work(&q, caller)) return 1;
    caller = 9;
    for (int i = 1; i < WORK_CAP; ++i)
        if (!offer_work(&q, i)) return 1;

    close_work(&q);
    bool rejected = !offer_work(&q, caller);
    printf("capacity=%d caller=%d closed_rejected=%d\n", WORK_CAP, caller, rejected);
    int copied = 77;
    bool accepted = take_work(&q, &copied);
    printf("copied=%d original_admitted=%d\n", copied, accepted);
    printf("remaining_ids=");
    int value; size_t drained = accepted ? 1 : 0;
    while (take_work(&q, &value)) {
        printf("%s%d", drained == 1 ? "" : ",", value);
        ++drained;
    }
    value = 77;
    bool preserved = !take_work(&q, &value) && value == 77;
    printf("\ndrained=%zu closed_empty_preserved=%d\n", drained, preserved);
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

Output:

```text
capacity=4 caller=9 closed_rejected=1
copied=7 original_admitted=1
remaining_ids=1,2,3
drained=4 closed_empty_preserved=1
```

The first take sees 7 even though caller now holds 9. The remaining IDs appear in FIFO order; the closed queue rejects the extra offer, drains four values, then preserves the empty-result sentinel. The capacity policy is wait while open and full, reject when closed.

**Separate actual heap-ownership fixture (native/owned-requests/owned.c)**

| Boundary | Owner after action | Release responsibility |
| --- | --- | --- |
| Offer accepted | Queue slot; caller pointer cleared | Queue must drain or transfer |
| Full or closed rejected | Caller retains request | Caller releases if not retried |
| Dequeue succeeds | Worker receives pointer; slot cleared | Worker releases after success or rejection |
| Copied response | No request pointer in reply | Worker still releases exactly once |
| Close / drain | Remaining accepted slots transferred | Drain each; rejected caller releases its own |

### The slot has its own copy

Why does changing the caller's integer not change the queued value?

The caller starts at 7; after the first offer the slot holds 7. The caller changes to 9 and three subsequent offers create live FIFO values 7,1,2,3. Close rejects the attempted 9 offer without modifying the queue. First take returns 7; 1,2,3 drain before closed-empty rejects. Caller remains 9.

The queue copies integers, not referent objects. This illustration follows the original 4-slot starter, not arbitrary edited code or an actual scheduler trace.

**Watch for:** Passing or copying a pointer does not copy its target. For pointer-bearing requests, specify whether admission borrows, clones or transfers ownership and who releases on failure. Do not hold a storage lock while blocking on queue capacity if the consumer needs that lock.

**Check:** What can be inferred from successful offer_work for the int request?

1. The slot holds a copy of the integer; execution is a separate step
2. The database has durably committed the request

<details><summary>Answer</summary>

The slot holds a copy of the integer; execution is a separate step. Queue admission copies the value only. Execution and durable acknowledgement require separate protocols.

</details>

**Try:** Edit the example in Browser Linux.  Save a copy of your current draft before restoring or editing, and paste it back when finished. Change caller = 9 to caller = 12. Run edited source: caller=12 but copied=7; the closed rejection stays 1. Change WORK_CAP = 4 to 3 in queue.h separately: remaining_ids=1,2 and drained=3. Explain the ownership boundary. Then run python3 tools/check_owned_requests.py --compiler gcc and repeat with --sanitize where available. Expect transferred=1 full_retained=1 closed_retained=1 drained=1; replies=1:ok:5,2:reject:5,3:ok:12; released=1,1,1,1 exactly_once=1. Identify the sole owner and release point for each ID.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.
- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/concurrent-storage-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=concurrent-storage-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

