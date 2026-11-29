# Chapter 37: Atomics and the C memory model

Part 8: Concurrency in C. Teaching baseline: C17.

Use C11/C17 atomics to protect individual shared operations. First compare actual relaxed and sequentially consistent counter totals; then reason about a sequential order and a one-shot release/acquire publication of ordinary data. These bounded POSIX fixtures deliberately avoid ordinary unsynchronized data races.

## Outcomes

- Distinguish atomic modification from publication of other data.
- Start with sequential consistency for compound reasoning.
- Explain acquire/release and why volatile is not synchronization.

## 37.1 Atomic operations and happens-before relationships

An atomic read-modify-write updates one atomic object without lost increments. Ordering other objects is a separate requirement.

Each run initializes its own atomic counter to zero, gives four workers the same immutable number of increments and order, and joins before loading the total. Both relaxed and sequentially consistent atomic fetch-add operations are indivisible read-modify-write operations on the same object. All increments contribute to that object's atomic modification order; relaxed does not mean a non-atomic read or write. Successful joins establish completion before the final load. This invariant does not show an ordering difference for other objects. A relaxed flag is not enough to publish an ordinary payload; the next lessons treat ordering and publication separately.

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
    unsigned each = 1000;
    unsigned relaxed = joined_counter(memory_order_relaxed, each);
    unsigned sequential = joined_counter(memory_order_seq_cst, each);
    printf("relaxed_total=%u seq_cst_total=%u expected=%u\n", relaxed, sequential, 4 * each);
    return 0;
}
```

Output:

```text
relaxed_total=4000 seq_cst_total=4000 expected=4000
```

Four workers each add one 1,000 times. The relaxed and seq_cst runs independently produce 4,000; all values fit unsigned on the target. The convenience atomic_fetch_add form uses seq_cst by default. No speed or lock-free guarantee follows from the result.

**What the two actual runs establish**

| Order of each fetch-add | Completed increments | What is not established |
| --- | --- | --- |
| Relaxed | 4 × 1000 = 4000 | Ordering another object |
| Sequentially consistent | 4 × 1000 = 4000 | Speedup or lock-free implementation |

**Watch for:** An atomic counter does not automatically protect a surrounding mutable table or pointer graph.

**Check:** Why does the relaxed counter still reach 4000?

1. Each fetch-add is atomic on total, and all workers join before the final load
2. Relaxed orders every ordinary access as if there were a global mutex

<details><summary>Answer</summary>

Each fetch-add is atomic on total, and all workers join before the final load. Atomicity of one object's updates and ordering of unrelated data are different guarantees. The join supplies the completion boundary.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux select native/examples/atomics-1/main.c. Change each from 1000 to 250. Run edited source: relaxed_total=1000 seq_cst_total=1000 expected=1000. Explain why the order choice does not change this counter invariant. Do not infer payload publication from the totals.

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

## 37.2 Sequential consistency first

Sequential consistency provides a single order for sequentially consistent atomic operations that respects each thread’s required ordering. Start with this ordering when reasoning about several atomic objects so their operations can be traced in one consistent order.

Default atomic exchange, store and load use sequential consistency. Exchange first returns the old value and installs 7. In each independent two-thread trial x=y=0. A stores x=1 before loading y; B stores y=1 before loading x. All those operations are sequentially consistent, so there is one consistent total order respecting required intra-thread order. If both reads saw zero, each read would have to precede the other worker's store, forming a cycle in that total order. This is impossible. The only possible pairs (A reads y, B reads x) are (0,1), (1,0) and (1,1). The actual finite trial checks the invariant without demanding a particular scheduler interleaving. Each worker writes only its own ordinary result and main reads after joins.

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

## 37.3 Acquire/release through concrete examples

Release and acquire can publish initialized ordinary data when the acquiring load reads the released flag value.

The worker fills both ordinary payload fields, then performs a release store of true to the atomic ready flag. main uses an acquire load until it observes the value true from that release. That synchronizes with the release: the earlier ordinary writes happen before main's subsequent ordinary reads. The code copies both fields before join, so the acquire/release relationship, not a join preceding the reads, establishes publication. The object remains alive and the writer does not write again. The join then concludes the worker's lifetime. The one-shot flag starts false and there is only one true store.

### Release/acquire can publish earlier writes

The acquiring load must observe the value from the releasing store.

The writer stores payload.value=42 and payload.twice=84, then stores true to ready with release ordering. The reader loads ready with acquire ordering until it reads the released true value. That synchronizes with the release; the earlier ordinary writes happen before the reader's later ordinary reads. The reader copies both fields before joining. This establishes one-shot publication, not scheduling time.

The ordering arrow depends on that read-from relationship. This is a one-shot protocol; reusing the flag requires a new protocol.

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

Output:

```text
published=42 twice=84
```

The release publishes value=42 and twice=84; acquire observes true, then main reads those fields. The model is an ordering dependency, not a measured scheduler trace.

**Watch for:** A relaxed flag would not supply the necessary synchronizes-with relationship for this ordinary payload. Do not replace these orders in this example. Repeated publication needs a new ownership and synchronization protocol. The sched_yield polling loop is a small native demonstration, not a fairness, latency or efficient-wait guarantee.

**Check:** To publish payload safely, which load must read the true value written by ready’s release store?

1. The acquire load of ready
2. Any unrelated relaxed counter load

<details><summary>Answer</summary>

The acquire load of ready. The acquire load of ready must observe the true written by the release store. Loads that still read false do not yet establish this payload-publication relationship.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux change payload.value = 42 to 17 and keep release/acquire. Run edited source: published=17 twice=34. Point to both ordinary writes and the acquire observation that must precede the reader's ordinary reads.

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

## 37.4 Why volatile does not provide thread synchronization

volatile changes certain access semantics but does not make ordinary shared accesses atomic or establish thread synchronization.

The volatile unsigned local is accessed only in main. Its evaluated volatile accesses have special abstract-machine semantics; volatile alone does not make the read-modify-write indivisible, establish happens-before or provide a mutex. The actual shared counter is atomic and uses four joined workers. Atomicity need not be implemented lock-free. Device access requires additional platform-specific contracts.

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

Output:

```text
local_volatile=3 atomic_total=4000
```

The local loop contributes 3 to its own object. The independent relaxed atomic counter contributes 4000 after joins; no other thread accesses local and no ordinary unsynchronized writes are executed.

**Watch for:** An observed correct result from a volatile shared counter does not establish a valid synchronization contract.

**Check:** Can volatile replace a mutex or atomic operation for shared increments?

1. Yes
2. No

<details><summary>Answer</summary>

No. It supplies neither the required atomic update nor the inter-thread ordering relationship.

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
3. Run atomics-3 with payload value 17; explain why the acquire observation, not the later join, orders both ordinary reads.
4. Run atomics-4 and the edited local loop. List each shared field in your own queue/database with its synchronization protocol. Choose Open Browser Linux and run make check-examples PART=8.

### Check your work

- Compare both atomic totals and the actual SC invariant; the model must not deliberately execute an ordinary C data race.
- Trace the release store read by acquire and the intervening happens-before relationships. Explain why volatile is not a substitute.
- Finite executions establish tested outputs, not universal orderings for different code, speed, lock-free implementation or fairness.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=8
```

Chapter workspace command: `make chapter CHAPTER=atomics`.

Generated from dist/part8.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/atomics
