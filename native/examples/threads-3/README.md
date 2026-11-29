# Data races and reproducible interleavings

Complete Linux example, ready to edit and run in the browser terminal.

## 35.3 Data races and reproducible interleavings

A C data race concerns conflicting accesses from different threads, at least one non-atomic, without the required happens-before ordering. A logical lost update can occur even with mutex-protected reads and writes.

Both runs begin with an independently initialized Experiment and two workers. In the split run each worker reads value under gate, unlocks, and reaches the two-party barrier. Both therefore hold the local copy zero before either writes. Each later locks and stores copy+increment; the second overwrites the first. In the whole run both reach the barrier before the protected read-modify-write; the lock serializes complete increments. Every shared value access by workers uses the same mutex. main reads only after both joins, then destroys the synchronization objects. The immutable policy and increment fields are initialized before creation.

### Mutual exclusion protects a complete critical section

Every participating access must follow the same locking contract.

Thread A locks mutex m, reads and updates shared state, then unlocks m. Thread B must acquire that same mutex before accessing the protected state. If A holds m, B waits to acquire it. The mutex must cover the complete invariant-changing operation, not just one convenient line.

Mutual exclusion requires all relevant accesses to use the protocol. Unsynchronized ordinary C data races have undefined behavior.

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

**Watch for:** Race-free individual reads and writes do not guarantee the application operation is indivisible. Do not remove locks: ordinary C conflicting unsynchronized non-atomic access can have undefined behavior.

**Check:** Which region must be protected to guarantee both increments contribute?

1. The entire read-modify-write for each worker
2. Only each separate read and write

<details><summary>Answer</summary>

The entire read-modify-write for each worker. The whole increment must use the same lock for its read and write. In the split version both protected snapshots are stale by the time the writes complete.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux select native/examples/threads-3/main.c. Change increment from 1 to 2 (keep all locks and the barrier). Run edited source: separate=2 whole=4 expected=4. Then restore 1. Explain why both runs are synchronized, yet only whole reaches the expected sum.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.
- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/threads-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=threads-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

