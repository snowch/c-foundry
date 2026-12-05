# Why volatile does not provide thread synchronization

Complete Linux example, ready to edit and run in the browser terminal.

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

