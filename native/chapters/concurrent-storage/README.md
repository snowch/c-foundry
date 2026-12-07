# Chapter 48: Build a concurrent storage service

Part 8: Concurrency in C. Teaching baseline: C17.

Build an explicit queue-to-owner boundary for a storage service. Compare native C11 threads with POSIX threads, use the bounded queue from the Coordination chapter, distinguish copied admission from execution and acknowledgements, and verify cooperative close and drain before destroying synchronization objects. Connect library safety to the service contract: one owner executes the table operation and records its outcome, with separate copied status for admission, execution and logging.

## Outcomes

- Choose and document the threading API.
- Transfer accepted requests without exposing mutable table internals.
- Drain or reject work predictably during shutdown.
- Distinguish actual table execution, log formatting/writing, and durable transaction guarantees.

## 48.1 C11 threading facilities versus POSIX threads

C11 threads and POSIX threads are separate APIs with different names and availability rules. Choose an adapter boundary rather than mixing their handles.

The ISO C threads.h facility is not guaranteed on every C17 implementation. The feature guard checks the declared absence; successful compilation, linking and execution of this exact native example establish actual support on the tested target. thrd_create/thrd_join use thrd_t and thrd_success; the standard worker returns int. POSIX uses pthread_t, zero success and a void * worker return. These handle types and entry-point signatures are not interchangeable. The [printf(3) ATTRIBUTES](https://snowch.github.io/c-foundry/#/manual/printf.3/ATTRIBUTES) row describes a Linux implementation contract (MT-Safe locale), not a C11 or POSIX thread-creation guarantee. The Part 8 [attributes(7) course note](https://snowch.github.io/c-foundry/#/reference/manual-attributes) explains separately owned buffers and a synchronized complete record. Review Chapter 33 [locale and encoding](https://snowch.github.io/c-foundry/#/chapter/portable-c/7); do not change global locale during worker execution. The optional owner-log experiment in lesson 3 uses actual POSIX queue and table sources and -pthread.

### main.c

```c
#include <stdio.h>
#if defined(__STDC_NO_THREADS__)
#error "C11 threads required for this example"
#endif
#include <threads.h>

int standard_worker(void *unused) {
    (void)unused;
    return 42;
}
int main(void) {
    thrd_t thread;
    int result = 0;
    if (thrd_create(&thread, standard_worker, NULL) != thrd_success) return 1;
    if (thrd_join(thread, &result) != thrd_success) return 1;
    printf("joined_result=%d\n", result);
    return 0;
}
```

Output:

```text
joined_result=42
```

thrd_create starts the standard_worker, thrd_join waits for completion and stores its int return in result; the actual program prints 42. Both operations are checked independently.

**Separate interfaces, not interchangeable handles**

| Operation | ISO C threads | POSIX threads |
| --- | --- | --- |
| Handle | thrd_t | pthread_t |
| Create | thrd_create | pthread_create |
| Join | thrd_join | pthread_join |
| Worker return | int | void * |
| Success | thrd_success | 0 |

**Watch for:** A language-version macro alone does not guarantee that an optional threading library is present.

**Check:** May pthread_t and thrd_t be assumed interchangeable?

1. No
2. Yes

<details><summary>Answer</summary>

No. They belong to distinct APIs and contracts.

</details>

**Try:** Edit the example in Browser Linux.  Save a copy of your current draft before restoring or editing, and paste it back when finished. In Browser Linux select native/examples/concurrent-storage-1/main.c. Change return 42 to 17 in standard_worker. Run edited source: joined_result=17. Point to the result output parameter. Repeat the original native example with CC=gcc and CC=clang; report each actual result, not blanket API availability.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.
- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/concurrent-storage-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=concurrent-storage-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## 48.3 A single writer processing requests

Give one writer exclusive ownership of in-memory state. A queued request is not an executed request; a copied result or error acknowledges what the writer actually did.

The producer queues copied IDs 1 through 8, then closes. The sole writer reads an ID, applies its numeric delta only if accepted by this teaching policy, and writes a copied Ack with ID, status and state after the request. Only the writer modifies state and replies; main reads them after both joins. The actual first run applies all eight; the second deliberately rejects ID 3 after admission, leaves state unchanged at that point and continues. Both runs produce one reply per admitted ID; main checks each ID, status and running result against separate expectations. There is no pointer to mutable state handed back, live response channel or durable acknowledgement. To bridge to a real table, revisit the [Chapter 22 independent table workshop](https://snowch.github.io/c-foundry/#/chapter/tables/practice) and native/examples/tables-5.c. Its supplied table contract checks insert, duplicate rejection, score update and deletion; the chapter workshop asks you to wrap actual operation statuses in copied request-ID replies. This is a learner extension, not already implemented in the aggregate starter. The optional application experiment below uses the original Coordination chapter bounded queue and the actual Chapter 24 insert_row table implementation. Two producers submit indices into an immutable four-request array; each producer submits an insertion and then a duplicate of its own row ID. The queue copies indices and preserves the order within each producer; the interleaving between producers is not promised. Only the writer accesses the table and log stream while the workers execute. It formats into its own local message and checks snprintf before writing a whole record. This is an application ownership rule beyond the library MT-Safe guarantee. The writer returns actual execution status and a separate logged flag; formatting failure after insertion does not undo the table operation. I/O failure may leave a partial record and successful stream writes do not establish durable storage. This fixture is a separate runnable application, not your owned TinyDB implementation or a transaction isolation proof. Before the experiment, read [printf(3), ATTRIBUTES](https://snowch.github.io/c-foundry/#/manual/printf.3/ATTRIBUTES) and the [attributes(7) course notes](https://snowch.github.io/c-foundry/#/reference/manual-attributes). The stored reply has one logged bit per request, not one shared logging result. A complete message fits only when the nonnegative snprintf count is strictly less than capacity; an equal count excludes the required null byte and denotes truncation.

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

**Try:** Edit the example in Browser Linux.  Save a copy of your current draft before restoring or editing, and paste it back when finished. Change WORK_ITEMS = 8 to 6 in main.c. Run edited source: all six IDs receive replies; reject_id=0 ends at 21, processed=6 applied=6; reject_id=3 ends at 18, processed=6 applied=5; ack_ok=1 for both. Find the rejected reply and unchanged state.

**Extend the example:**  Optional manual-to-application transfer: review the linked printf(3) ATTRIBUTES and attributes(7) course notes above. Predict which request IDs report OK or DUPLICATE, how many rows remain, the number of complete log records and which outcomes change when capacity is reduced from 64 to 4. For a mixed-capacity prediction, compare capacities 25, 26, 32 and 33 before running. Count each message’s bytes without the separate log prefix or terminating null; determine each request’s logged bit, total complete records and unchanged execution reply. Which producer order is guaranteed? Do not infer one global arrival order. In Browser Linux from /root/work/c-foundry run python3 tools/check_storage_log.py --compiler gcc and repeat with clang. The checker builds the complete source below with the existing queue and table files, independently checks every reply and actual table row, verifies exact log sets, per-ID logged bits and within-producer order when both records exist, including equal-length, mixed and full-fit capacities and Grace score edits. It also detects defined incorrect reply controls, a uniform logging flag and an incorrect <= boundary without removing synchronization. To run your own edited source, create a scratch directory with work=$(mktemp -d), copy native/demos/storage-log.c to "$work/main.c", and edit that copy (nano "$work/main.c"); change capacity and Grace score independently. Compile from the course root with gcc -std=c17 -Wall -Wextra -Wpedantic -Werror -pthread -I native/examples/concurrent-storage-3 -I native/examples/execution-6 "$work/main.c" native/examples/concurrent-storage-3/queue.c native/examples/execution-6/table.c -o "$work/program", then "$work/program". Use the same command again for each edit. The included code is actual POSIX C in Browser Linux or native Linux, not an inline Wasm thread demonstration; the scratch copy and checker leave your source files untouched.

```c
#define _POSIX_C_SOURCE 200809L
#include "queue.h"
#include "table.h"
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

enum { REQUESTS = 4 };
typedef struct { unsigned request; Row row; } Request;
typedef struct { bool processed; Status result; bool logged; } Reply;
typedef struct {
    WorkQueue *queue;
    const Request *requests;   /* Immutable until all three workers have joined. */
    FILE *log;                 /* Only the owner writes while workers run. */
    size_t capacity;           /* Immutable logical bound for the owner's message. */
    Table table;               /* Only the owner accesses this during execution. */
    Reply replies[REQUESTS];    /* Copied results, read by main after join. */
} Service;
typedef struct { Service *service; int first; bool admitted; } Client;

static const char *status_name(Status result) {
    switch (result) {
    case OK: return "OK";
    case DUPLICATE: return "DUPLICATE";
    case FULL: return "FULL";
    case INVALID: return "INVALID";
    case MISSING: return "MISSING";
    }
    return "UNKNOWN";
}

static void *submit(void *arg) {
    Client *client = arg;
    /* The existing queue copies the integer slot index, not the row itself.
       Both referenced Request objects remain immutable and alive. */
    client->admitted = offer_work(client->service->queue, client->first) &&
                       offer_work(client->service->queue, client->first + 1);
    return NULL;
}

static void *owner(void *arg) {
    Service *s = arg;
    int slot;
    while (take_work(s->queue, &slot)) {
        if (slot < 0 || slot >= REQUESTS || s->replies[slot].processed)
            exit(1);
        const Request *request = &s->requests[slot];
        Status result = insert_row(&s->table, request->row);
        char message[64];       /* Owner-only storage, not a shared array. */
        int n = snprintf(message, s->capacity,
                         "request=%u row=%" PRIu32 " status=%s",
                         request->request, request->row.id, status_name(result));
        bool logged = false;
        if (n >= 0 && (size_t)n < s->capacity) {
            /* Owner serializes the whole record, not just each library call.
               I/O failure can still leave a partial record. */
            logged = fputs("log ", s->log) != EOF &&
                     fputs(message, s->log) != EOF &&
                     fputc('\n', s->log) != EOF;
        }
        /* Record-formatting failure does not undo the in-memory operation. */
        s->replies[slot] = (Reply){true, result, logged};
    }
    return NULL;
}

int main(void) {
    const Request requests[REQUESTS] = {
        {1, {1, "Ada", 90}}, {2, {1, "Other", 0}},
        {3, {2, "Grace", 80}}, {4, {2, "Other", 0}}
    };
    size_t capacity = 64;       /* Try a smaller logical capacity. */
    if (capacity == 0 || capacity > 64) return 1;
    FILE *log = tmpfile();
    if (!log) return 1;
    WorkQueue queue;
    init_work(&queue);
    Service s = {.queue=&queue, .requests=requests, .log=log, .capacity=capacity};
    Client clients[] = {{&s, 0, false}, {&s, 2, false}};
    pthread_t writer, producers[2];
    CHECK(pthread_create(&writer, NULL, owner, &s));
    for (size_t i = 0; i < 2; ++i)
        CHECK(pthread_create(&producers[i], NULL, submit, &clients[i]));
    for (size_t i = 0; i < 2; ++i)
        CHECK(pthread_join(producers[i], NULL));
    close_work(&queue);
    CHECK(pthread_join(writer, NULL));

    bool ok = clients[0].admitted && clients[1].admitted;
    size_t records = 0;
    if (fflush(log) != 0 || fseek(log, 0, SEEK_SET) != 0) ok = false;
    char line[96];
    while (ok && fgets(line, sizeof line, log)) {
        if (fputs(line, stdout) == EOF) ok = false;
        ++records;
    }
    if (ferror(log)) ok = false;
    if (fclose(log) != 0) ok = false;
    for (size_t i = 0; i < REQUESTS; ++i) {
        Reply reply = s.replies[i];
        if (!reply.processed) ok = false;
        if (printf("reply=%u result=%s logged=%d\n", requests[i].request,
                   status_name(reply.result), reply.logged) < 0) ok = false;
    }
    for (size_t i = 0; i < s.table.count; ++i) {
        Row row = s.table.rows[i];
        if (printf("row=%" PRIu32 " name=%s score=%" PRIu32 "\n",
                   row.id, row.name, row.score) < 0) ok = false;
    }
    if (printf("rows=%zu records=%zu\n", s.table.count, records) < 0) ok = false;
    destroy_work(&queue);
    return ok ? 0 : 1;
}
```

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.
- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/concurrent-storage-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=concurrent-storage-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 48.4 Shutdown, cancellation, and concurrency testing

Shutdown must wake blocked participants and decide what happens to already accepted work. Cooperative closure is easier to reason about than abrupt cancellation.

Each independently initialized run starts a producer and consumer. The producer copies eight IDs, closes twice, and returns. The consumer drains accepted IDs until closed-and-empty. main waits for both joins, verifies every ID in order and the count and total, then checks that further offers reject and empty takes preserve output. Only then does it destroy synchronization objects. The actual blocked wait/close behavior is separately tested by tools/check_coordination.py at capacities 4,3,1. This fixture teaches cooperative closure, not asynchronous cancellation; a cancelled thread needs separately designed cleanup/ownership rules. [Read the optional ThreadSanitizer note](https://snowch.github.io/c-foundry/#/tools/threadsanitizer) for detector scope and limitations. Distinguish rejected execution (the worker can report an error and release its request) from worker/infrastructure failure. The CHECK macro exits the demonstration process on a nonzero pthread result; it does not implement recoverable shutdown. A recoverable coordinator must detect the failure, close and broadcast to wake blocked participants, join all remaining users, account for each queued and in-flight request, and either produce an explicit failure reply and release it or transfer it to a new safe owner. No owner should release an already transferred object. That policy and asynchronous cancellation are not implemented here. In the owner-log experiment, main joins both producers, closes the queue, then joins the owner before reading its table, replies or stream, checking I/O and destroying the queue. Thread safety is not async-signal safety: do not run this formatting/logging sequence or mutex operations in an asynchronous signal handler. A stream log is not a transaction log or a durable commit; transaction isolation needs a separate application protocol (introduced in [transaction ownership](https://snowch.github.io/c-foundry/#/chapter/multi-client/2)).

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

## Build it yourself

Use a bounded copied-request queue as a foundation for a single-writer storage service.

1. Run concurrent-storage-1 and compare the actual standard thread result with the POSIX API taught earlier.
2. Run concurrent-storage-2 with edited caller and capacity; distinguish copied admission, rejected offer and retained caller ownership.
3. Run the separate actual owned-request fixture: python3 tools/check_owned_requests.py --compiler gcc. Read native/owned-requests/README.md and owned.c; verify successful transfer, full/closed caller retention, rejected execution and exactly one release per ID. Repeat with --sanitize if available.
4. Run concurrent-storage-3 with six IDs. Inspect every reply and the rejected ID 3; describe how a real response channel and durable acknowledgement would differ.
5. Revisit the Chapter 22 table workshop (#/chapter/tables/practice) and native/examples/tables-5.c. Run make example EXAMPLE=tables-5 RUN_ONLY=1 to see 2 | Grace | 88 and table contract passed; make example EXAMPLE=tables-5 checks that output. Extend a separate draft of the owner with request IDs 1: insert Ada90 ID1 → OK; 2: insert Grace80 ID2 → OK; 3: duplicate ID2 Other0 → DUPLICATE; 4: update ID2 score88 → OK; 5: delete ID1 → OK. Return copied request ID and Status from the actual table API. Compare every intermediate logical state using the independent table fixture in Chapter 22; final row is only ID2 Grace88. The queued int fixture does not do this automatically.
6. Run concurrent-storage-4 with 25 cycles, then python3 tools/check_coordination.py --compiler gcc for full/empty blocked wait and closure fixtures. Use Open Browser Linux to run make check-examples PART=8.
7. Run the owner-log application fixture from lesson 3. Before running, predict each actual insert status; then predict complete records at capacities 25, 26, 32 and 33, then reduce the logical message capacity and edit the Grace score in a scratch copy. Compare execution replies, final rows and complete log records separately. The logged bit is not durable acknowledgement.

### Check your work

- Every admitted request obtains one copied reply or a drained value. Rejected execution leaves the writer state unchanged at that request; rejected admission retains ownership.
- Both joins return before destruction, shutdown broadcasts the conditions, and closed-empty take preserves output.
- Distinguish a finite test from starvation freedom, asynchronous cancellation and durable storage guarantees.
- The separate owned fixture proves transfer and release for its four distinct allocated IDs; do not attribute heap ownership transfer to copied integers. In your table extension distinguish successful admission from copied execution statuses and any future durable commit.
- Explain why only one owner accesses table and stream during execution, why distinct requests retain their per-producer order but not a fixed global order, and why MT-Safe does not imply an atomic operation, signal-handler safety or transaction isolation. Check each request’s logged bit independently, including exact-count truncation and mixed successful/failed formatting in one run.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=8
```

Chapter workspace command: `make chapter CHAPTER=concurrent-storage`.

Generated from dist/part8.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/concurrent-storage
