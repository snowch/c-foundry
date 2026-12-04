# Sequential consistency first

Complete Linux example, ready to edit and run in the browser terminal.

## 40.2 Sequential consistency first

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

