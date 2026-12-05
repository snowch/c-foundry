# Chapter 46: Atomics and the C memory model

Part 8: Concurrency in C. Teaching baseline: C17.

Use C11/C17 atomics to protect individual shared operations. First compare actual relaxed and sequentially consistent counter totals; then reason about a sequential order and a one-shot release/acquire publication of ordinary data. These bounded POSIX fixtures deliberately avoid ordinary unsynchronized data races. Connect these guarantees to actual compiler instructions and a simplified cache-line ownership model.

## Outcomes

- Distinguish atomic modification from publication of other data.
- Start with sequential consistency for compound reasoning.
- Explain acquire/release and why volatile is not synchronization.
- Distinguish per-object atomic modification order, target instruction ordering and modeled cache coherence.

## 46.1 Atomic operations and happens-before relationships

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

## 46.2 Sequential consistency first

Sequential consistency provides a single order for sequentially consistent atomic operations that respects each thread’s required ordering. Start with this ordering when reasoning about several atomic objects so their operations can be traced in one consistent order.

Default atomic exchange, store and load use sequential consistency. Exchange first returns the old value and installs 7. In each independent two-thread trial x=y=0. A stores x=1 before loading y; B stores y=1 before loading x. All those operations are sequentially consistent, so there is one consistent total order respecting required intra-thread order. If both reads saw zero, each read would have to precede the other worker's store, forming a cycle in that total order. This is impossible. The only possible pairs (A reads y, B reads x) are (0,1), (1,0) and (1,1). The actual finite trial checks the invariant without demanding a particular scheduler interleaving. Each worker writes only its own ordinary result and main reads after joins. The C sequentially consistent total order is not a cache ownership trace. Coherence of one memory location does not by itself establish the C ordering across two independent atomic objects. Compare the store-buffer model below, which illustrates why shared visibility is not a sequentially consistent order. Its pending-store outcome is not permitted by the actual sequentially consistent C trial.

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
    atomic_uint x, y;
    unsigned read_a, read_b;
} Trial;

void *worker_a(void *arg) {
    Trial *t = arg;
    atomic_store(&t->x, 1);
    t->read_a = atomic_load(&t->y);
    return NULL;
}
void *worker_b(void *arg) {
    Trial *t = arg;
    atomic_store(&t->y, 1);
    t->read_b = atomic_load(&t->x);
    return NULL;
}
int main(void) {
    atomic_uint state;
    atomic_init(&state, 0);
    unsigned previous = atomic_exchange(&state, 7);
    printf("previous=%u current=%u\n", previous, atomic_load(&state));

    unsigned trials = 40, both_zero = 0;
    for (unsigned i = 0; i < trials; ++i) {
        Trial t;
        atomic_init(&t.x, 0); atomic_init(&t.y, 0);
        t.read_a = t.read_b = 99;
        pthread_t a, b;
        CHECK(pthread_create(&a, NULL, worker_a, &t));
        CHECK(pthread_create(&b, NULL, worker_b, &t));
        CHECK(pthread_join(a, NULL));
        CHECK(pthread_join(b, NULL));
        if (t.read_a > 1 || t.read_b > 1) return 1;
        if (t.read_a == 0 && t.read_b == 0) ++both_zero;
    }
    printf("sc_trials=%u both_zero=%u\n", trials, both_zero);
    return both_zero != 0;
}
```

Output:

```text
previous=0 current=7
sc_trials=40 both_zero=0
```

The first line observes the exchange with a single thread. The next line reports forty actual joined trials and zero impossible pairs. The table describes permitted operation orders; it is not a trace or a promise every allowed pair will occur during a particular run.

**Permitted sequential orders; not observed scheduler traces**

| Operation order | A reads y | B reads x |
| --- | --- | --- |
| A store; A load; B store; B load | 0 | 1 |
| B store; B load; A store; A load | 1 | 0 |
| A store; B store; A load; B load | 1 | 1 |
| Both loads read 0 (would require a cycle) | Impossible | Impossible |

**Watch for:** A clean finite run is evidence about those executions. Use the total-order argument for the invariant, not a frequency claim. Do not weaken a protocol's ordering without re-establishing its full synchronization contract.

**Check:** Can both sequentially consistent loads in this particular trial read zero?

1. No: it would require a cycle in the common sequential order
2. Yes: threads can execute concurrently, so the sequential order can contain a cycle

<details><summary>Answer</summary>

No: it would require a cycle in the common sequential order. Each store precedes its worker's load; reading zero requires the other store to be later than that load. Satisfying both creates an impossible cycle.

</details>

**Try:** Edit the example in Browser Linux.  Change atomic_init(&state, 0) to 2 and atomic_exchange(&state, 7) to 9. Run edited source: previous=2 current=9; sc_trials=40 both_zero=0. Change trials to 10 separately. The observed count changes, but the impossible pair remains forbidden by the model.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomics (included in the explanation above) — Read atomic operations and their memory-order contracts.
- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.

**Optional further reading (internet required):**

- [C reference: atomics](https://en.cppreference.com/w/c/atomic.html)
- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/atomics-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=atomics-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 46.3 Acquire/release through concrete examples

Release and acquire can publish initialized ordinary data when the acquiring load reads the released flag value.

Both ordinary payload writes are sequenced-before the release store of true to atomic ready. main uses an acquire load until it observes the value true from that release. The acquire reads-from that release, so the release synchronizes-with the acquire; the acquire is sequenced-before both ordinary reads. The transitive chain establishes happens-before from each ordinary write to the ordinary reads. The code copies both fields before join, so the acquire/release relationship, not a join preceding the reads, establishes publication. The object remains alive and the writer does not write again. The join then concludes the worker's lifetime. The one-shot flag starts false and there is only one true store. Inspect the complete publish and observe functions and native listing in the atomics/1 machine evidence. On the recorded x86-64 target, release and acquire compile to ordinary movl instructions with the required ordering; this is not a portable promise. The acquire must observe the release (or an appropriate release sequence) before reading the ordinary payload. The store-buffer model in the previous reading is a hardware illustration, not a substitute for this C happens-before proof.

### Release/acquire can publish earlier writes

The acquiring load must observe the value from the releasing store.

Writer ordinary stores payload.value=42 and payload.twice=84 are sequenced-before release store ready=true. The reader acquire reads-from that release, so release synchronizes-with acquire. Acquire is sequenced-before both ordinary reads; therefore both writes happen-before those reads. The reader copies both fields before joining. This is an example ordering, not measured scheduling time.

The ordinary writes happen-before the ordinary reads via the named sequenced-before and synchronizes-with edges. Reusing this one-shot flag needs a new protocol; the alternate join-first variant does not poll.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdatomic.h>
#include <sched.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

atomic_bool ready;
typedef struct { int value, twice; } Payload;
Payload payload;

void *publish_payload(void *unused) {
    (void)unused;
    payload.value = 42;
    payload.twice = payload.value * 2;
    atomic_store_explicit(&ready, true, memory_order_release);
    return NULL;
}
int main(void) {
    atomic_init(&ready, false);
    pthread_t writer;
    CHECK(pthread_create(&writer, NULL, publish_payload, NULL));
    while (!atomic_load_explicit(&ready, memory_order_acquire))
        sched_yield();
    int value = payload.value, twice = payload.twice;
    CHECK(pthread_join(writer, NULL));
    printf("published=%d twice=%d\n", value, twice);
    return 0;
}
```

**Predict before running:** For a one-shot payload changed to value 19 and twice 38, predict the ordinary values after the acquire observes true from the release. Which dependency protects the two reads before join?

Output:

```text
published=42 twice=84
```

The release publishes value=42 and twice=84; acquire observes true, then main reads those fields. The model is an ordering dependency, not a measured scheduler trace.

**Watch for:** A relaxed flag would not supply the necessary synchronizes-with relationship for this ordinary payload. Do not replace these orders in this example. Repeated publication needs a new ownership and synchronization protocol. The sched_yield polling loop is a small native demonstration, not a fairness, latency or efficient-wait guarantee. A successful join before the reads is a separate valid protocol; it cannot order reads that already happened before join.

**Check:** The writer stores ordinary fields 19 and 38, then release-stores true to ready. The reader observes that true with acquire. Which statement is justified?

1. A relaxed load of another counter would establish the same publication
2. The reader can read 19 and 38 through the release/acquire happens-before chain
3. Every read of ready, even false, publishes the payload

<details><summary>Answer</summary>

The reader can read 19 and 38 through the release/acquire happens-before chain. Only observing the true value from the release establishes the stated synchronizes-with chain before the ordinary payload reads. The object remains alive and the writer does not write again; join concludes its lifetime.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux change payload.value = 42 to 17 and keep release/acquire. Run edited source: published=17 twice=34. Point to both ordinary writes and the acquire observation that must precede the reader's ordinary reads. For a separate valid join-completion variant, restore 42. In main.c replace the while (!atomic_load_explicit(&ready, memory_order_acquire)) loop (including sched_yield()), the following int value/twice declaration, and the following CHECK(pthread_join(writer, NULL)); with exactly two statements in this order: CHECK(pthread_join(writer, NULL)); then int value = payload.value, twice = payload.twice;. Run edited source. Expected published=42 twice=84. In this variant the successful join establishes completion before both reads; no polling occurs. Do not weaken the flag synchronization when using the original read-before-join path.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomics (included in the explanation above) — Read atomic operations and their memory-order contracts.
- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.

**Optional further reading (internet required):**

- [C reference: atomics](https://en.cppreference.com/w/c/atomic.html)
- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/atomics-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=atomics-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 46.4 Why volatile does not provide thread synchronization

volatile changes certain access semantics but does not make ordinary shared accesses atomic or establish thread synchronization.

The volatile unsigned local is accessed only in main. Its evaluated volatile accesses have special abstract-machine semantics; volatile alone does not make the read-modify-write indivisible, establish happens-before or provide a mutex. The actual shared counter is atomic and uses four joined workers. Atomicity need not be implemented lock-free. Device access requires additional platform-specific contracts. Cache coherence does not rescue an unsynchronized ordinary C access: a data race is still undefined behavior. False sharing is possible even with two distinct valid atomic objects.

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

int main(void) {
    volatile unsigned local = 0;
    for (unsigned i = 0; i < 3; ++i)
        ++local;
    printf("local_volatile=%u atomic_total=%u\n", local, joined_counter(memory_order_relaxed, 1000));
    return 0;
}
```

**Predict before running:** Keep the volatile object local and let its loop count to 7. Keep the four joined workers and their original atomic increments. Predict both printed counts and which object actually requires synchronization.

Output:

```text
local_volatile=3 atomic_total=4000
```

The local loop contributes 3 to its own object. The independent relaxed atomic counter contributes 4000 after joins; no other thread accesses local and no ordinary unsynchronized writes are executed.

**Watch for:** An observed correct result from a volatile shared counter does not establish a valid synchronization contract.

**Check:** The local volatile loop runs seven times and four joined workers each perform 1000 relaxed atomic increments. Which outcome and interpretation is correct?

1. Both totals are 7 because volatile orders every access
2. The shared counter must be volatile to reach 4000
3. Local 7 and shared 4000; the shared atomic updates, not volatile, supply indivisibility

<details><summary>Answer</summary>

Local 7 and shared 4000; the shared atomic updates, not volatile, supply indivisibility. Only main accesses local; volatile does not make a shared increment indivisible or establish happens-before. The atomic counter accumulates four times 1000 and is read after joins. This is a valid comparison without a deliberately executed data race.

</details>

**Try:** Edit the example in Browser Linux.  Change the local loop bound from 3 to 5. Run edited source: local_volatile=5 atomic_total=4000. Which variable is local, which receives worker updates, and why does volatile not provide inter-thread synchronization?

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomics (included in the explanation above) — Read atomic operations and their memory-order contracts.
- [Read free(3)](../../manuals/free.3.txt) (included) — Check valid pointer arguments and access after deallocation.
- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.

**Optional further reading (internet required):**

- [C reference: atomics](https://en.cppreference.com/w/c/atomic.html)
- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

**Use the documentation (optional):** Does volatile make ordinary shared accesses atomic or establish inter-thread synchronization?

<details><summary>Compare your answer</summary>

No. volatile is not a substitute for atomic operations or synchronization. Use documented atomic ordering or mutex-based rules to establish the required relationships.

</details>

Native source: `native/examples/atomics-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=atomics-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Separate atomicity, sequential ordering, and one-shot payload publication.

1. Run atomics-1 with both orders and the edited 250 increments; explain the invariant and join.
2. Run atomics-2 and compare the actual impossible-pair count with the total-order table. Do not interpret the table as a measured schedule.
3. Run atomics-3 with payload value 17; explain why the acquire observation, not the later join, orders both ordinary reads. Then restore 42 and follow the exact join-first edit with no polling; compare the named sequencing and synchronization edges.
4. Run atomics-4 and the edited local loop. List each shared field in your own queue/database with its synchronization protocol. Choose Open Browser Linux and run make check-examples PART=8.
5. In the atomics/1 machine model, predict ownership transfers for alternating versus grouped writes and distinct lines. Complete the unfamiliar 32-byte-line transfer. Inspect the actual RMW and publication listing, then run python3 tools/check_machine_coherence.py --compiler gcc in Browser Linux; compare both joined totals and publication results.

### Check your work

- Compare both atomic totals and the actual SC invariant; the model must not deliberately execute an ordinary C data race.
- Trace the release store read by acquire and the intervening happens-before relationships. Explain why volatile is not a substitute.
- Finite executions establish tested outputs, not universal orderings for different code, speed, lock-free implementation or fairness.
- Distinguish false sharing, true sharing, and a C data race. Model counts are not physical measurements; explain why target instruction ordering does not replace the C synchronization contract.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=8
```

Chapter workspace command: `make chapter CHAPTER=atomics`.

Generated from dist/part8.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/atomics
