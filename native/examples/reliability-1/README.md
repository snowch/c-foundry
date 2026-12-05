# Concurrent workloads and contention measurements

Complete Linux example, ready to edit and run in the browser terminal.

## 70.1 Concurrent workloads and contention measurements

A contention workload should preserve correctness while collecting schedule-dependent metrics. Do not require one exact interleaving to pass.

The coordinator owns service_lock while a worker performs one actual try-lock, sees EBUSY, increments the atomic count and signals a semaphore. The worker then takes the lock after the coordinator releases it and finishes one increment; the coordinator waits for the signal, not for the worker to acquire the held lock. The controlled case must observe one busy attempt. After joining and resetting counters, WORKERS workers each perform PER_WORKER protected increments; EBUSY increments busy_attempts before normal acquisition, zero means the lock was acquired, and any other reported status makes CHECK terminate the example. A distinct CHECK-local variable keeps the caller status intact. The native-host test tools/check_contention.py checks the single-worker all-success path and a test-only injected non-EBUSY return without calling POSIX with invalid arguments. All joins precede the check of processed and busy <= processed. The actual schedule-dependent count is printed on stderr, separately from deterministic stdout checked by the runner. A busy initial attempt does not establish blocked duration, fairness, throughput or physical CPU performance. Instrumentation itself changes the work.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <pthread.h>
#include <semaphore.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>

enum { WORKERS=4, PER_WORKER=1000 };
#define CHECK(call) do { int checked_status_=(call); if(checked_status_) { \
    fprintf(stderr,"thread error %d\n",checked_status_); exit(EXIT_FAILURE); } } while(0)
static pthread_mutex_t service_lock=PTHREAD_MUTEX_INITIALIZER;
static atomic_uint busy_attempts;
static unsigned processed;
static sem_t observed_busy;

static void *requests(void *unused) {
    (void)unused;
    for(unsigned i=0;i<PER_WORKER;++i) {
        int try_status=pthread_mutex_trylock(&service_lock);
        if(try_status==EBUSY) {
            atomic_fetch_add(&busy_attempts,1);
            CHECK(pthread_mutex_lock(&service_lock));
        } else CHECK(try_status);
        ++processed;
        CHECK(pthread_mutex_unlock(&service_lock));
    }
    return NULL;
}
static void *forced_request(void *unused) {
    (void)unused;
    /* The coordinator owns the lock until the attempt has been observed. */
    int try_status=pthread_mutex_trylock(&service_lock);
    if(try_status!=EBUSY) exit(EXIT_FAILURE);
    atomic_fetch_add(&busy_attempts,1);
    if(sem_post(&observed_busy)!=0) exit(EXIT_FAILURE);
    CHECK(pthread_mutex_lock(&service_lock));
    ++processed;
    CHECK(pthread_mutex_unlock(&service_lock));
    return NULL;
}
int main(void) {
    atomic_init(&busy_attempts,0);
    if(sem_init(&observed_busy,0,0)!=0) return 1;
    pthread_t worker;
    CHECK(pthread_mutex_lock(&service_lock));
    CHECK(pthread_create(&worker,NULL,forced_request,NULL));
    int status;
    do { status=sem_wait(&observed_busy); } while(status==-1 && errno==EINTR);
    if(status!=0) return 1;
    CHECK(pthread_mutex_unlock(&service_lock));
    CHECK(pthread_join(worker,NULL));
    if(sem_destroy(&observed_busy)!=0) return 1;
    if(processed!=1 || atomic_load(&busy_attempts)!=1) return 1;
    printf("controlled_requests=%u controlled_busy=%u\n",processed,atomic_load(&busy_attempts));
    processed=0; atomic_store(&busy_attempts,0);
    pthread_t workers[WORKERS];
    for(unsigned i=0;i<WORKERS;++i) CHECK(pthread_create(&workers[i],NULL,requests,NULL));
    for(unsigned i=0;i<WORKERS;++i) CHECK(pthread_join(workers[i],NULL));
    unsigned busy=atomic_load(&busy_attempts);
    if(processed!=WORKERS*PER_WORKER || busy>processed) return 1;
    printf("requests=%u busy_bounded=%d\n",processed,busy<=processed);
    fprintf(stderr,"observed_busy_attempts=%u\n",busy);
    CHECK(pthread_mutex_destroy(&service_lock));
    return 0;
}
```

Output:

```text
controlled_requests=1 controlled_busy=1
requests=4000 busy_bounded=1
```

The controlled case prints one request and one busy attempt. The ordinary workload prints 4000 requests and a successful bound; observed_busy_attempts on stderr can vary from 0 to 4000. The program returns failure if either invariant fails. No database requests are executed.

**Separate the observed schedule from the invariant**

| Case | Completed increments | Initial busy attempts |
| --- | --- | --- |
| Controlled attempt | 1 | 1, established by semaphore handshake |
| Ordinary four workers | 4000 | Observed value in 0–4000 |
| Edited two workers | 2000 | Observed value in 0–2000 |

**Watch for:** Do not infer wait duration from an initially busy try-lock. Different schedules can pass the same request-count invariant; an emulated guest is not a physical multicore benchmark.

**Check:** For fixed worker and per-worker request counts, which metric has a deterministic expected value?

1. The total processed requests
2. The number of contended attempts

<details><summary>Answer</summary>

The total processed requests. The controlled schedule has one forced busy attempt, but the ordinary four-worker schedule may meet the lock in different states. Its total completed protected increments is fixed.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux run make example EXAMPLE=reliability-1 RUN_ONLY=1. Change WORKERS=4 to WORKERS=2 in main.c, keeping PER_WORKER=1000 and all derived counts unchanged. Run edited source; expect controlled_requests=1 controlled_busy=1 and requests=2000 busy_bounded=1. Record the actual observed_busy_attempts on stderr across repeated runs and explain why this is not elapsed time.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.
- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.

**Optional further reading (internet required):**

- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)
- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)

Native source: `native/examples/reliability-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=reliability-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

