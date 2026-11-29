# Atomic operations and happens-before relationships

Complete Linux example, ready to edit and run in the browser terminal.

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

