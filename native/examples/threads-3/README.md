# Data races and reproducible interleavings

Complete Linux example, ready to edit and run in the browser terminal.

## 44.3 Data races and reproducible interleavings

Conflicting accesses target the same memory location and at least one modifies it. A C data race occurs when conflicting accesses are in different threads, at least one is non-atomic, and neither happens before the other. A logical lost update can occur even when every access is synchronized.

Happens-before is an ordering guarantee: the initialization before a successful pthread_create is visible to the worker, its completed accesses precede a successful join return, and an unlock synchronizes protected work with a later acquisition of the same mutex. The mutex permits one holder of the protected region at a time. The two-party barrier waits for both workers; it is a rendezvous, not mutual exclusion. Both runs begin with independently initialized Experiment objects. In the split run each worker reads value under gate, unlocks and reaches the barrier. Both therefore hold the local copy zero before either writes. The first locked write stores the increment using the still-current zero; the second stores the same increment using a stale zero, losing the first update. In the whole run both reach the barrier before the protected read-modify-write; the lock serializes complete increments. Every worker access to the shared value uses the same mutex. main reads only after both joins, then destroys the synchronization objects. The immutable policy and increment are initialized before creation. The included [printf(3)](https://snowch.github.io/c-foundry/#/manual/printf.3) ATTRIBUTES row says MT-Safe locale for the listed formatting interfaces; it describes a Linux library contract, not every C library. That does not order writes to the same caller-owned character array, guarantee the ordering of output, or make two separate calls one application operation. Keep locale settings stable during worker execution. In the [offline attributes(7) note](https://snowch.github.io/c-foundry/#/reference/manual-attributes), open the Part 8 exercise: each worker formats into its own Job message array, then shares one mutex across the complete log record.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

typedef struct {
    pthread_mutex_t gate;
    pthread_barrier_t barrier;
    int value, increment;
    bool whole;
} Experiment;

void *update(void *arg) {
    Experiment *e = arg;
    int copy = 0;
    if (!e->whole) {
        CHECK(pthread_mutex_lock(&e->gate));
        copy = e->value;
        CHECK(pthread_mutex_unlock(&e->gate));
    }
    int result = pthread_barrier_wait(&e->barrier);
    if (result != 0 && result != PTHREAD_BARRIER_SERIAL_THREAD) exit(1);
    CHECK(pthread_mutex_lock(&e->gate));
    if (e->whole) e->value += e->increment;
    else e->value = copy + e->increment;
    CHECK(pthread_mutex_unlock(&e->gate));
    return NULL;
}

int run_updates(bool whole, int increment) {
    Experiment e;
    e.value = 0; e.increment = increment; e.whole = whole;
    CHECK(pthread_mutex_init(&e.gate, NULL));
    CHECK(pthread_barrier_init(&e.barrier, NULL, 2));
    pthread_t a, b;
    CHECK(pthread_create(&a, NULL, update, &e));
    CHECK(pthread_create(&b, NULL, update, &e));
    CHECK(pthread_join(a, NULL));
    CHECK(pthread_join(b, NULL));
    int final = e.value;
    CHECK(pthread_barrier_destroy(&e.barrier));
    CHECK(pthread_mutex_destroy(&e.gate));
    return final;
}

int main(void) {
    int increment = 1;
    int split = run_updates(false, increment);
    int whole = run_updates(true, increment);
    printf("separate=%d whole=%d expected=%d\n", split, whole, 2 * increment);
    return 0;
}
```

**Predict before running:** Use the existing rendezvous and locks with both increments changed to 3. Predict split and whole totals before looking at the comparison. Why is neither a measurement of scheduling time?

Output:

```text
separate=1 whole=2 expected=2
```

The split run prints 1 for two attempts of +1; whole prints 2. The barrier schedules the dependency (both initial snapshots complete) but not the order in which the workers later acquire the lock. The displayed table is one permitted ordering with equivalent final value if A and B are interchanged.

**One valid ordering in the split run, not a runtime trace**

| Stage | Worker A | Worker B | Shared value |
| --- | --- | --- | --- |
| Before barrier | reads 0 under gate | reads 0 under gate | 0 |
| After both snapshots | writes 1 under gate | waiting for gate / not yet written | 1 |
| Final | done | writes stale 1 under gate | 1 |
| Whole increment run | increments under gate | increments under gate (either order) | 2 |

**Watch for:** Race-free individual reads and writes do not guarantee the application operation is indivisible. Do not remove locks: ordinary C conflicting unsynchronized non-atomic access can have undefined behavior. Do not try an ordinary unsynchronized shared-array write to demonstrate a problem. Output that looks correct cannot prove thread safety.

**Check:** Both mutex-protected split reads see zero before either writes; each worker adds 3. Which results follow?

1. Split 6, whole 6
2. Split 3, whole 6
3. Split 0, whole 3

<details><summary>Answer</summary>

Split 3, whole 6. Each split write stores the same stale zero plus 3. The whole lock serializes the read-modify-write and therefore reaches 6. All shared accesses remain synchronized; this is a logical lost update, not evidence of an ordinary C data race.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux select native/examples/threads-3/main.c. Change increment from 1 to 2 (keep all locks and the barrier). Run edited source: separate=2 whole=4 expected=4. Then restore 1. Explain why both runs are synchronized, yet only whole reaches the expected sum.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.
- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/threads-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=threads-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

