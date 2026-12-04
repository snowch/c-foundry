# Atomic operations and happens-before relationships

Complete Linux example, ready to edit and run in the browser terminal.

## 45.1 Atomic operations and happens-before relationships

An atomic read-modify-write updates one atomic object without lost increments. Ordering other objects is a separate requirement.

Each run initializes its own atomic counter to zero, gives four workers the same immutable number of increments and order, and joins before loading the total. Both relaxed and sequentially consistent atomic fetch-add operations are indivisible read-modify-write operations on the same object. All increments contribute to that object's atomic modification order; relaxed does not mean a non-atomic read or write. Successful joins establish completion before the final load. This invariant does not show an ordering difference for other objects. A relaxed flag is not enough to publish an ordinary payload; the next lessons treat ordering and publication separately. In the subsequent two-worker comparison, each separate atomic load sees initial zero before the two-party barrier allows either atomic store. Each store writes 1, so the per-object modification order contains initial 0, first store 1, second store 1. No ordinary conflicting access is unsynchronized, but the compound increment loses an update. In the RMW variant both workers first rendezvous, then each fetch-add indivisibly reads its prior value and writes the next: modification order 0,1,2, returned prior values 0 and 1 in whichever thread order. The actual printed prior values are sorted after joins; sorting is not an observed interleaving. Open the embedded cache-line model. Compare alternating and grouped writes to separate atomic objects in one modeled line, then move the second counter to a different line. All joined totals stay correct; only the modeled ownership transfer count changes.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdatomic.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

typedef struct {
    atomic_uint total;
    unsigned increments;
    memory_order order;
} CounterRun;

void *increment_counter(void *arg) {
    CounterRun *run = arg;
    for (unsigned i = 0; i < run->increments; ++i)
        atomic_fetch_add_explicit(&run->total, 1, run->order);
    return NULL;
}

unsigned joined_counter(memory_order order, unsigned increments) {
    CounterRun run;
    atomic_init(&run.total, 0);
    run.increments = increments;
    run.order = order;
    pthread_t threads[4];
    for (unsigned i = 0; i < 4; ++i)
        CHECK(pthread_create(&threads[i], NULL, increment_counter, &run));
    for (unsigned i = 0; i < 4; ++i)
        CHECK(pthread_join(threads[i], NULL));
    return atomic_load_explicit(&run.total, memory_order_relaxed);
}

typedef struct {
    atomic_uint total;
    pthread_barrier_t barrier;
    bool rmw;
} PairRun;
typedef struct { PairRun *run; unsigned previous; } PairJob;

void *pair_worker(void *arg) {
    PairJob *job=arg; PairRun *run=job->run;
    unsigned old=0;
    if(!run->rmw) old=atomic_load_explicit(&run->total,memory_order_relaxed);
    int result=pthread_barrier_wait(&run->barrier);
    if(result!=0 && result!=PTHREAD_BARRIER_SERIAL_THREAD) exit(1);
    if(run->rmw) old=atomic_fetch_add_explicit(&run->total,1,memory_order_relaxed);
    else atomic_store_explicit(&run->total,old+1,memory_order_relaxed);
    job->previous=old;
    return NULL;
}
void compare_pair(bool rmw) {
    PairRun run; atomic_init(&run.total,0); run.rmw=rmw;
    CHECK(pthread_barrier_init(&run.barrier,NULL,2));
    PairJob jobs[]={{&run,99},{&run,99}};
    pthread_t a,b;
    CHECK(pthread_create(&a,NULL,pair_worker,&jobs[0]));
    CHECK(pthread_create(&b,NULL,pair_worker,&jobs[1]));
    CHECK(pthread_join(a,NULL)); CHECK(pthread_join(b,NULL));
    unsigned lo=jobs[0].previous,hi=jobs[1].previous;
    if(lo>hi){unsigned swap=lo;lo=hi;hi=swap;}
    printf("%s_total=%u %s=%u,%u\n",rmw?"rmw":"separate",
           atomic_load_explicit(&run.total,memory_order_relaxed),
           rmw?"rmw_previous":"separate_loaded",lo,hi);
    CHECK(pthread_barrier_destroy(&run.barrier));
}

int main(void) {
    unsigned each = 1000;
    unsigned relaxed = joined_counter(memory_order_relaxed, each);
    unsigned sequential = joined_counter(memory_order_seq_cst, each);
    printf("relaxed_total=%u seq_cst_total=%u expected=%u\n", relaxed, sequential, 4 * each);
    compare_pair(false);
    compare_pair(true);
    return 0;
}
```

Output:

```text
relaxed_total=4000 seq_cst_total=4000 expected=4000
separate_total=1 separate_loaded=0,0
rmw_total=2 rmw_previous=0,1
```

Four workers each add one 1,000 times. The relaxed and seq_cst runs independently produce 4,000; all values fit unsigned on the target. The convenience atomic_fetch_add form uses seq_cst by default. No speed or lock-free guarantee follows from the result. The two independent pair runs show that atomicity of a single load/store does not make the compound read-modify-write indivisible. separate_total=1 with both loaded zeros; rmw_total=2 with prior values 0 and 1 sorted.

**Actual joined totals and sorted prior values; modification order derived from the source, not a trace**

| Operation case | Joined total | Loaded or returned prior values | Derived modification order |
| --- | --- | --- | --- |
| Relaxed fetch-add (4 workers) | 4000 | Not recorded | 0 … 4000 |
| Sequentially consistent fetch-add (4 workers) | 4000 | Not recorded | 0 … 4000 |
| Separate atomic load/store (2 workers) | 1 | Both loaded 0 | 0 → 1 → 1 |
| Relaxed fetch-add (2 workers) | 2 | Returned 0 and 1 | 0 → 1 → 2 |

**Watch for:** An atomic counter does not automatically protect a surrounding mutable table or pointer graph. A count updated atomically is not a lock for a caller-owned formatting buffer or multi-call log record. Compare the mutex in [the Part 8 logging exercise](https://snowch.github.io/c-foundry/#/reference/manual-attributes); a completed log line is not a database transaction or a crash-durability guarantee.

**Check:** Why can the separate atomic load/store pair lose an increment?

1. The two distinct loads and stores are atomic but the compound increment is not indivisible
2. Relaxed makes the counter an ordinary non-atomic object

<details><summary>Answer</summary>

The two distinct loads and stores are atomic but the compound increment is not indivisible. Both snapshots are zero before either store; both write one. For each fetch-add the prior value and update are one atomic operation in that object's modification order. The numeric total and ordering of unrelated objects are distinct guarantees.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux select native/examples/atomics-1/main.c. Change each from 1000 to 250. Run edited source: relaxed_total=1000 seq_cst_total=1000 expected=1000. Explain why the order choice does not change this counter invariant. Do not infer payload publication from the totals. The additional two-worker comparison still prints separate_total=1 separate_loaded=0,0 and rmw_total=2 rmw_previous=0,1. Explain why both variants are data-race-free but only the indivisible fetch-add counts both increments.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomics (included in the explanation above) — Read atomic operations and their memory-order contracts.
- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.

**Optional further reading (internet required):**

- [C reference: atomics](https://en.cppreference.com/w/c/atomic.html)
- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/atomics-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=atomics-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

