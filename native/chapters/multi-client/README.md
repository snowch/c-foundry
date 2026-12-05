# Chapter 66: Multiple clients, one safe writer

Part 11: Advanced TinyDB. Teaching baseline: C17.

Serialize requests from distinct client sessions through a bounded copied-value queue and one state owner. Verify identities and execution replies, protect transaction ownership, and distinguish blocking, immediate rejection, timeout and duplicate-request policies. These are bounded native or inline in-memory models, not a network server or durable acknowledgement protocol.

## Outcomes

- Separate scheduling from execution and durable acknowledgement.
- Bind transaction state to a session.
- Bound pending requests and define backpressure.

## 66.1 Request scheduling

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

## 66.2 Transaction boundaries

A transaction boundary must belong to a session, not merely to whichever request arrives next. Other clients cannot commit or mutate another client’s working state.

Also editable and runnable inline in the browser course.

This single-threaded owner model associates one active working value with a nonzero session ID. Begin takes ownership and copies committed to working. SET, COMMIT and ROLLBACK check active and matching owner before touching state. Four separate calls from session 2 are rejected while session 1 works; after each, compare owner, active, committed and working against a saved snapshot. Session 1 commits and releases ownership. Session 2 then obtains ownership, changes its private working value, rolls back, and leaves committed unchanged. No concurrency, disk log or disconnect timer is implemented in this fixture. The numeric session IDs are trusted internal labels under the serialized-owner precondition, not authenticated client identities. A real service must separately establish and validate the session identity at its boundary.

### main.c

```c
#include <stdbool.h>
#include <stdio.h>

typedef struct {
    unsigned owner;
    bool active;
    int committed, working;
} SessionDB;

bool tx_begin(SessionDB *db, unsigned session) {
    if (!session || db->active) return false;
    db->owner=session; db->working=db->committed; db->active=true;
    return true;
}
bool tx_set(SessionDB *db, unsigned session, int value) {
    if (!db->active || db->owner!=session) return false;
    db->working=value; return true;
}
bool tx_commit(SessionDB *db, unsigned session) {
    if (!db->active || db->owner!=session) return false;
    db->committed=db->working; db->active=false; db->owner=0;
    return true;
}
bool tx_rollback(SessionDB *db, unsigned session) {
    if (!db->active || db->owner!=session) return false;
    db->working=db->committed; db->active=false; db->owner=0;
    return true;
}
bool same_state(SessionDB a, SessionDB b) {
    return a.owner==b.owner && a.active==b.active &&
        a.committed==b.committed && a.working==b.working;
}
int main(void) {
    SessionDB db={0};
    bool zero_rejected=!tx_begin(&db,0);
    if (!tx_begin(&db,1) || !tx_set(&db,1,42)) return 1;
    SessionDB before=db;
    bool begin=!tx_begin(&db,2) && same_state(db,before);
    bool set=!tx_set(&db,2,99) && same_state(db,before);
    bool commit=!tx_commit(&db,2) && same_state(db,before);
    bool rollback=!tx_rollback(&db,2) && same_state(db,before);
    bool right=tx_commit(&db,1);
    printf("zero_rejected=%d other_begin=%d other_set=%d other_commit=%d other_rollback=%d\n",
           zero_rejected,begin,set,commit,rollback);
    printf("owner_committed=%d value=%d active=%d owner=%u\n",
           right,db.committed,db.active,db.owner);
    if (!tx_begin(&db,2) || !tx_set(&db,2,99)) return 1;
    bool rolled=tx_rollback(&db,2);
    printf("next_rollback=%d committed=%d working=%d active=%d owner=%u\n",
           rolled,db.committed,db.working,db.active,db.owner);
    return 0;
}
```

Output:

```text
zero_rejected=1 other_begin=1 other_set=1 other_commit=1 other_rollback=1
owner_committed=1 value=42 active=0 owner=0
next_rollback=1 committed=42 working=42 active=0 owner=0
```

The wrong-session calls leave every field unchanged. Session 1 publishes 42 and clears active/owner. Session 2 later starts, sets 99 and rolls back; both working and committed return to 42 with no active transaction. The flags mean rejection plus full state preservation, not just a Boolean return.

### Only the owning session may finish a transaction

Which logical state changes after each request?

Session 1 obtains ownership and sets working to 42 while committed remains 0. Every wrong-session operation preserves owner 1/active, committed 0 and working 42. Session 1 commits to 42 and releases ownership. Session 2 begins and sets working 99, then rolls back to committed 42 and releases ownership.

These rows are derived from the original source and the verified state-preservation checks, not a runtime trace. The fixture provides neither concurrent execution nor durable commit.

**Watch for:** Serializing individual requests does not automatically serialize a multi-request transaction under one owner.

**Check:** Can session 2 roll back the working value while session 1 owns it?

1. No: owner must match for every mutation or completion
2. Yes: any serialized request can finish the active transaction

<details><summary>Answer</summary>

No: owner must match for every mutation or completion. Serialization alone does not establish transaction ownership. Wrong-session operations preserve all four fields.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/multi-client/2). Change only tx_set(&db,1,42) to tx_set(&db,1,17). Run code: all rejection flags stay 1; owner_committed=1 value=17 active=0 owner=0; next_rollback=1 committed=17 working=17 active=0 owner=0. Identify the ownership check shared by SET, COMMIT and ROLLBACK.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: transactions (included in the explanation above) — Compare BEGIN, COMMIT, and ROLLBACK with the deliberately smaller transaction model.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: transactions](https://www.sqlite.org/lang_transaction.html)
- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

Native source: `native/examples/multi-client-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=multi-client-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 66.3 Contention and backpressure

Backpressure makes overload behavior explicit. A system must decide whether a full queue blocks, rejects, or sheds work under a documented policy.

The original offer_work waits while open and full. The new local admission.c variants use the same queue mutex/ring invariant: try_admit checks once; admit_until waits with an absolute deadline on the queue's default CLOCK_REALTIME condition, and after each return rechecks closed/full. If a timeout returns while still open and full, report TIMED_OUT without inserting. If space exists at recheck, admission can succeed; the deadline limits waiting, not work already admitted. The actual fixture fills the queue, tests immediate full and an already-expired epoch deadline (not an elapsed-time measurement), closes, tests closed rejection, then drains all original IDs. An independent single-writer ledger tests request deduplication for a bounded one-session ID space: records store original delta and reply, same-ID/same-delta returns the old reply without applying again, conflicting same-ID/different-delta rejects without changing state or output. Only IDs and deltas 1–8 are supported; each ID is applied at most once, so the total fits int. A separate native-host/CI controlled future-deadline test, python3 tools/check_admission.py --compiler gcc, observes the timed-wait entry then has the coordinator close or free one slot. It checks actual CLOSED or ADMITTED and FIFO contents at capacities 4, 2 and 1 (fifty of each outcome per capacity by default), without treating timing as a hardware measurement. In the tested emulated Browser Linux guest, even a one-repetition run timed out before the first capacity completed; use the ordinary example there, not this controlled runner. A successful timed wait returns zero; a non-timeout nonzero return is reported by the CHECK policy, terminating this demonstration. The controlled runner injects a known non-timeout return in the test-only wrapper without calling POSIX with invalid objects.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include "admission.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

typedef enum { FIRST, REPLAY, CONFLICT, INVALID } Execution;
typedef struct { bool seen; int delta, reply; } Applied;
typedef struct { Applied records[8]; int state; } Ledger;

Execution apply_once(Ledger *l, int id, int delta, int *reply) {
    if (id<1 || id>8 || delta<1 || delta>8) return INVALID;
    Applied *entry=&l->records[id-1];
    if (entry->seen) {
        if (entry->delta!=delta) return CONFLICT;
        *reply=entry->reply; return REPLAY;
    }
    l->state+=delta;
    *entry=(Applied){true,delta,l->state};
    *reply=entry->reply; return FIRST;
}
int main(void) {
    WorkQueue q; init_work(&q);
    for (int i=1;i<=WORK_CAP;++i)
        if (!offer_work(&q,i)) return 1;
    Admission full=try_admit(&q,99);
    const struct timespec expired={0,0};
    Admission timeout=admit_until(&q,99,&expired);
    close_work(&q);
    Admission closed=try_admit(&q,99);
    bool fifo=true;
    for(int i=1;i<=WORK_CAP;++i) {
        int out=77;
        if (!take_work(&q,&out) || out!=i) fifo=false;
    }
    int out=77;
    bool drained=!take_work(&q,&out) && out==77;
    printf("queue_bound=%d full=%d timed_out=%d closed=%d fifo=%d drained=%d\n",
        WORK_CAP,full==FULL,timeout==TIMED_OUT,closed==CLOSED,fifo,drained);
    destroy_work(&q);

    init_work(&q);
    bool try_ok=try_admit(&q,5)==ADMITTED && take_work(&q,&out) && out==5;
    bool deadline_ok=admit_until(&q,6,&expired)==ADMITTED && take_work(&q,&out) && out==6;
    close_work(&q); destroy_work(&q);
    printf("open_try=%d open_expired=%d\n",try_ok,deadline_ok);

    Ledger l; memset(&l,0,sizeof l); int reply=77;
    bool first=apply_once(&l,1,5,&reply)==FIRST && reply==5;
    bool next=apply_once(&l,2,3,&reply)==FIRST && reply==8;
    bool replay=apply_once(&l,1,5,&reply)==REPLAY && reply==5 && l.state==8;
    reply=77;
    bool conflict=apply_once(&l,1,6,&reply)==CONFLICT && reply==77 && l.state==8;
    bool invalid=apply_once(&l,0,1,&reply)==INVALID && reply==77 && l.state==8;
    printf("first=%d next=%d replay_old_reply=%d conflict_preserved=%d invalid_preserved=%d state=%d\n",
           first,next,replay,conflict,invalid,l.state);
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

### admission.h

```c
#ifndef CF_ADMISSION_H
#define CF_ADMISSION_H
#include "queue.h"
#include <time.h>
typedef enum { ADMITTED, FULL, CLOSED, TIMED_OUT } Admission;
Admission try_admit(WorkQueue *q, int value);
Admission admit_until(WorkQueue *q, int value, const struct timespec *deadline);
#endif
```

### admission.c

```c
#include "admission.h"
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#define CHECK(call) do { \
    int checked_status = (call); \
    if (checked_status) { fprintf(stderr, "thread error %d\n", checked_status); exit(1); } \
} while (0)

/* Both policies share the same queue mutex and ring contract. */
static Admission admit_locked(WorkQueue *q, int value) {
    if (q->closed) return CLOSED;
    if (q->count == WORK_CAP) return FULL;
    q->data[(q->head + q->count) % WORK_CAP] = value;
    ++q->count;
    CHECK(pthread_cond_signal(&q->ready));
    return ADMITTED;
}
Admission try_admit(WorkQueue *q, int value) {
    CHECK(pthread_mutex_lock(&q->lock));
    Admission status = admit_locked(q,value);
    CHECK(pthread_mutex_unlock(&q->lock));
    return status;
}
Admission admit_until(WorkQueue *q, int value, const struct timespec *deadline) {
    CHECK(pthread_mutex_lock(&q->lock));
    while (q->count == WORK_CAP && !q->closed) {
        int wait_status = pthread_cond_timedwait(&q->space,&q->lock,deadline);
        if (wait_status == ETIMEDOUT) {
            if (!q->closed && q->count == WORK_CAP) {
                CHECK(pthread_mutex_unlock(&q->lock));
                return TIMED_OUT;
            }
        } else CHECK(wait_status);
    }
    Admission status = admit_locked(q,value);
    CHECK(pthread_mutex_unlock(&q->lock));
    return status;
}
```

Output:

```text
queue_bound=4 full=1 timed_out=1 closed=1 fifo=1 drained=1
open_try=1 open_expired=1
first=1 next=1 replay_old_reply=1 conflict_preserved=1 invalid_preserved=1 state=8
```

All four original queued IDs remain in order after full, expired-deadline and closed rejections. The ledger applies ID 1 delta5, then ID 2 delta3 to reach 8. Retrying ID 1 returns original reply5 while state remains 8; conflicting delta6 preserves output77 and state8. This is a bounded in-memory owner model, not persistent deduplication or a network response guarantee. A second queue has immediate space; both try_admit and the expired-deadline variant can admit without waiting, so both open flags are 1. An invalid zero request ID also preserves the sentinel and state.

**Actual bounded admission outcomes**

| Case | Returned status | Queued values |
| --- | --- | --- |
| Open full; try_admit | FULL | Unchanged |
| Open full; expired deadline | TIMED_OUT | Unchanged |
| Closed full; try_admit | CLOSED | Unchanged |
| Drain after close | FIFO take then false | Original values only |
| Open with space; already expired deadline | ADMITTED | Insert without waiting |

**Watch for:** A timeout before admission is not a timeout after execution. Real retries must include session/request identity, payload matching, reply retention and durable idempotency rules as appropriate. A lost response does not prove that an admitted request failed.

**Check:** A request was admitted but its reply did not arrive before a response deadline. What is known?

1. Execution may be unknown; consult the same request identity and recorded result rather than apply a new logical mutation
2. The response timeout proves the request was never admitted

<details><summary>Answer</summary>

Execution may be unknown; consult the same request identity and recorded result rather than apply a new logical mutation. An admission timeout while full means no insertion in this policy; a later missing response after admission does not determine execution or commit. The bounded ledger returns the original reply for the same ID and matching delta without applying it again; conflicting payload rejects.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux select queue.h and change WORK_CAP = 4 to 2. Run edited source: queue_bound=2 with all five status flags still 1; the open-space and ledger output lines remain unchanged. Explain why capacity is a simultaneous pending limit, whereas retry identity controls effects after admission. In Browser Linux, run make example EXAMPLE=multi-client-3 CC=gcc (or CC=clang) for the actual immediate-expired, full, space, closed and replay cases. On a native Linux host only, run python3 tools/check_admission.py --compiler gcc for the controlled future-deadline cases. Read native/admission-checks/README.md for the observer and deadline limits. For each capacity the runner also prints PASS injected non-timeout error after checking that the actual fail-fast path reports the injected status.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- [Read free(3)](../../manuals/free.3.txt) (included) — Check valid pointer arguments and access after deallocation.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

**Use the documentation (optional):** Does a thread-safe queue guarantee that a transaction composed of several requests is isolated?

<details><summary>Compare your answer</summary>

No. Queue synchronization protects its own operations. Transaction admission, ownership, visibility, and commit boundaries require their own contract and implementation.

</details>

Native source: `native/examples/multi-client-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=multi-client-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Verify a bounded multi-session request path and distinguish admission, processing and idempotent logical effects.

1. Run multi-client-1 with six IDs; inspect every copied session/ID reply sorted by ID, not a scheduler trace.
2. As a separate learner extension, change the queue slot type from int to Request containing unsigned session and id, and copy that struct on admission. Submit (session1,request1) and (session2,request1), then verify distinct copied reply pairs (1,1) and (2,1). Do not derive identities from parity in that extension. The original fixture still carries only the integer ID.
3. Run the inline multi-client-2 with changed owner value 17; explain wrong-session SET/COMMIT/ROLLBACK preservation and next-session rollback.
4. Run multi-client-3 with queue capacity 2. Compare actual full, already-expired timed admission, closed rejection and FIFO drain. Inspect the old replay reply and conflicting-payload rejection.
5. In Browser Linux run make example EXAMPLE=multi-client-3 CC=gcc and inspect native/admission-checks/waits.c and README.md. The controlled future-deadline runner is host-only: on native Linux run python3 tools/check_admission.py --compiler gcc and repeat with --compiler clang to verify CLOSED after closure and ADMITTED after making space, with exact FIFO contents and preserved empty output. Host CI uses the default fifty per outcome. The emulated guest timed out even with one repetition; use --sanitize only on a supported native runtime.
6. Choose Open Browser Linux and run make check-examples PART=11. Design a persistent session/request result retention contract for your database, without claiming the in-memory ledger supplies durability.

### Check your work

- Per-session order and unique IDs must be checked independently of total; other sessions cannot mutate an owned transaction.
- Distinguish full/timeout/closed before admission, rejected execution, replay of a stored response and durable commit. Retried logical mutation must not be applied twice in this bounded ledger.
- Explain why the fixture does not measure queue wait latency, execute a network protocol or prove fairness.
- An admitted request whose response is missing may have executed. Distinguish that unknown outcome from the tested pre-admission timeout and return a prior copied reply only for a matching logical identity. Trusted numeric labels in this model are not authentication.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=11
```

Chapter workspace command: `make chapter CHAPTER=multi-client`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/multi-client
