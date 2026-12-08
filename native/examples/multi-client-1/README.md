# Request scheduling

Complete Linux example, ready to edit and run in the browser terminal.

## 67.1 Request scheduling

Multiple clients need a request order that storage can enforce and responses can identify. Arrival time is not necessarily admission order.

The fixture has two actual producer threads and one owner. Session 1 submits odd IDs and session 2 even IDs; the unique bounded ID encodes the session in this teaching example. Each producer owns its admitted count. A canonical queue copies every ID; FIFO follows successful admission order, not wall-clock arrival. The owner alone records each reply, checks unique IDs and in-session order and updates its total. main joins both producers before closing, joins the owner, then verifies all expected identities and admission counts. It prints replies sorted by ID from the reply array, not a trace of actual interleaving. A real protocol needs explicitly carried session and request IDs, response delivery and durability policies. The session value is derived from the copied integer; the slot does not carry a separate session field.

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
typedef struct { WorkQueue *q; int session; unsigned admitted; } Client;
typedef struct { int session, id; bool seen; } Reply;
typedef struct {
    WorkQueue *q;
    Reply replies[WORK_ITEMS];
    size_t processed;
    long total;
    bool unique, session_order;
} Owner;

void *submit(void *arg) {
    Client *c = arg;
    for (int id = c->session; id <= WORK_ITEMS; id += 2) {
        if (!offer_work(c->q, id)) return NULL;
        ++c->admitted;
    }
    return NULL;
}
void *process(void *arg) {
    Owner *o = arg;
    int next[2] = {1,2}, id;
    while (take_work(o->q, &id)) {
        if (id < 1 || id > WORK_ITEMS || o->replies[id-1].seen) {
            o->unique = false;
            continue;
        }
        int session = (id-1)%2 + 1;
        if (id != next[session-1]) o->session_order = false;
        next[session-1] += 2;
        o->replies[id-1] = (Reply){session,id,true};
        ++o->processed; o->total += id;
    }
    return NULL;
}
int main(void) {
    WorkQueue q; init_work(&q);
    Client clients[] = {{&q,1,0},{&q,2,0}};
    Owner owner = {.q=&q,.unique=true,.session_order=true};
    pthread_t a,b,writer;
    CHECK(pthread_create(&writer,NULL,process,&owner));
    CHECK(pthread_create(&a,NULL,submit,&clients[0]));
    CHECK(pthread_create(&b,NULL,submit,&clients[1]));
    CHECK(pthread_join(a,NULL)); CHECK(pthread_join(b,NULL));
    close_work(&q);
    CHECK(pthread_join(writer,NULL));
    bool matches = owner.processed == WORK_ITEMS &&
        clients[0].admitted == (WORK_ITEMS+1)/2 && clients[1].admitted == WORK_ITEMS/2;
    printf("replies_by_id=");
    for (int i=0;i<WORK_ITEMS;++i) {
        Reply r=owner.replies[i];
        matches = matches && r.seen && r.id==i+1 && r.session==i%2+1;
        printf("%s%d:%d",i?",":"",r.session,r.id);
    }
    printf("\nclients=2 scheduled=%zu unique=%d session_order=%d replies_match=%d owner_total=%ld\n",
           owner.processed,owner.unique,owner.session_order,matches,owner.total);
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
replies_by_id=1:1,2:2,1:3,2:4,1:5,2:6,1:7,2:8
clients=2 scheduled=8 unique=1 session_order=1 replies_match=1 owner_total=36
```

Each session has four submissions; the actual owner processes eight unique IDs totaling 36. The checks validate per-session order (odd or even sequence) and every reply's session/ID. Different global admission orders are permitted but the printed replies are intentionally sorted by ID.

**Watch for:** Do not close the queue when the first producer finishes; the other may still submit. Do not correlate responses solely by arrival or total count. A live response channel requires a separate completion protocol.

**Check:** What identity is actually copied by this queue and how is the session assigned?

1. A unique integer request ID is copied; this fixture derives session from its odd/even parity
2. The queue copies a separate session field and guarantees global arrival order

<details><summary>Answer</summary>

A unique integer request ID is copied; this fixture derives session from its odd/even parity. The slot stores only the integer ID. The owner derives the session and stores both session/ID in the reply; sorted replies are not a scheduler trace. A real carried request must explicitly contain both identities.

</details>

**Try:** Edit the example in Browser Linux.  Change WORK_ITEMS = 8 to 6 in main.c, run edited source in Browser Linux. Expect replies 1:1,2:2,1:3,2:4,1:5,2:6; scheduled=6 unique=1 session_order=1 replies_match=1 owner_total=21. Why can the global interleaving vary even when the printed sorted pairs agree?

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

Native source: `native/examples/multi-client-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=multi-client-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

