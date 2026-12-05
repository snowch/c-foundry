# Contention and backpressure

Complete Linux example, ready to edit and run in the browser terminal.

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

