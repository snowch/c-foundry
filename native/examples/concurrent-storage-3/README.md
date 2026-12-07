# A single writer processing requests

Complete Linux example, ready to edit and run in the browser terminal.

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

