# Chapter 44: Threads, lifetimes, and shared state

Part 8: Concurrency in C. Teaching baseline: C17.

Start POSIX workers using live argument objects, join before reading results, and distinguish concurrency, parallelism and a logical lost update. Threads in one process share its address space; this chapter exercises threads, not process creation or interprocess communication. These native Linux examples verify completed work without claiming simultaneous scheduling or deliberately executing an ordinary C data race.

## Outcomes

- Keep worker arguments alive until joined.
- Use synchronization for shared mutable state.
- Reproduce an interleaving without deliberately executing a C data race.

## 44.1 Concurrency versus parallelism

Concurrency means multiple activities may be in progress. Parallelism means work actually executes simultaneously; a concurrent program may run on one CPU.

Each worker receives the address of a different initialized Job, with input 1, 2, 3 or 4. Workers write only their own result; main does not read it until pthread_join for that worker succeeds. The order in which main prints rows is the loop order, not worker scheduling order. These bounded products and the total fit int. The CHECK macro reports a nonzero pthread return code and terminates this small demonstration process; production code needs a partial-start cleanup policy. Compare the hardware-context model below: the same logical results can finish in different invented schedules, but neither the model nor the joined C output measures physical parallelism.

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

typedef struct { int input, result; } Job;

void *twice_job(void *arg) {
    Job *job = arg;
    job->result = job->input * 2;
    return NULL;
}

int main(void) {
    pthread_t threads[4];
    Job jobs[4];
    for (int i = 0; i < 4; ++i) {
        jobs[i] = (Job){i + 1, 0};
        CHECK(pthread_create(&threads[i], NULL, twice_job, &jobs[i]));
    }
    int joined = 0, sum = 0;
    for (int i = 0; i < 4; ++i) {
        CHECK(pthread_join(threads[i], NULL));
        ++joined;
        sum += jobs[i].result;
        printf("job=%d input=%d result=%d\n", i, jobs[i].input, jobs[i].result);
    }
    printf("joined=%d sum=%d\n", joined, sum);
    return 0;
}
```

Output:

```text
job=0 input=1 result=2
job=1 input=2 result=4
job=2 input=3 result=6
job=3 input=4 result=8
joined=4 sum=20
```

Create the four Job objects and start their workers, then join in array index order. The actual printed job rows show inputs and results 1→2, 2→4, 3→6 and 4→8. The running sum reaches 20 regardless of worker scheduling.

**Starter rows printed after each corresponding join; running sum derived from the source, not printed per row**

| Job index | Input | Result | Running sum |
| --- | --- | --- | --- |
| 0 | 1 | 2 | 2 |
| 1 | 2 | 4 | 6 |
| 2 | 3 | 6 | 12 |
| 3 | 4 | 8 | 20 |

**Watch for:** The creation and join operations have overhead. Four completed worker results do not establish four CPUs, simultaneous execution, worker completion order or speedup. Benchmark a stated workload separately.

**Check:** Do joined= and sum= establish that the worker threads executed simultaneously?

1. No
2. Yes

<details><summary>Answer</summary>

No. Joined results establish completed work, not simultaneous scheduling.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux select native/examples/threads-1/main.c. Change (Job){i + 1, 0} to (Job){i + 2, 0}. Run edited source in Linux; the four inputs become 2,3,4,5, results 4,6,8,10 and sum=28. joined stays 4. Explain why print order stays the same even if scheduling differs.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.
- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/threads-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=threads-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 44.2 Thread lifetimes and shared memory

Worker arguments and result storage must outlive every access. Returning from a scope can invalidate pointers even when the thread still runs.

job has automatic storage in main and remains alive during creation, worker access and join. pthread_create receives &job, not a copy of the object. The worker borrows that pointer, reads stable input and writes result; successful pthread_join synchronizes its completed writes with main's subsequent read. No heap allocation or transfer occurs. Passing an address to a thread never extends the object's lifetime.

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

typedef struct { int input, result; } Job;

void *twice_job(void *arg) {
    Job *job = arg;
    job->result = job->input * 2;
    return NULL;
}

int main(void) {
    Job job = {21, 0};
    pthread_t thread;
    CHECK(pthread_create(&thread, NULL, twice_job, &job));
    CHECK(pthread_join(thread, NULL));
    printf("input=%d result=%d\n", job.input, job.result);
    return 0;
}
```

**Predict before running:** Revisit the worker lifetime before a coordinator task: if an initialized Job has input 13 and result 0, what result can main read after a successful join? Why is creation alone not enough?

Output:

```text
input=21 result=42
```

main initializes {21,0}, creates one worker, joins it, then reads the completed result 42. The dependency diagram is an ordering model, not a recording of time spent waiting.

### Join keeps the shared Job use ordered

When may main read result and let job leave scope?

When may main read result and let job leave scope? Dependency; main; Worker. 1; Create job {21,0}; pass &job; Starts with access to the same Job; 2; pthread_join waits; Writes result=42; returns; 3; join returns; read result=42; Finished; 4; job may leave scope; No further access. Ordering, not elapsed time. Worker completion → successful join return → main reads result.. The one Job object remains alive throughout worker access. Thread scheduling and simultaneous execution are not demonstrated by these rows.

The one Job object remains alive throughout worker access. Thread scheduling and simultaneous execution are not demonstrated by these rows. Illustration of the supplied example; edits do not update this picture.

**Watch for:** Detaching a worker does not extend the lifetime of its borrowed argument. If a worker can outlive main's scope, design a longer-lived owner and a completion or ownership-transfer protocol. Never use a pointer after its object lifetime ends.

**Check:** A caller passes an automatic Job with input 13 to the same doubling worker. Creation succeeds. When is reading its completed result 26 justified?

1. After a successful join while the object remains alive
2. As soon as pthread_create returns
3. As soon as the pointer is copied to the worker argument

<details><summary>Answer</summary>

After a successful join while the object remains alive. Creation does not establish worker completion or extend the object lifetime. Successful join orders the completed writes before main reads result, so the doubled value is 26.

</details>

**Try:** Edit the example in Browser Linux.  Select native/examples/threads-2/main.c in Browser Linux. Change Job job = {21, 0} to {12, 0}; run edited source. Expect input=12 result=24. Point to the statement that establishes completed worker access before main reads result.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.
- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

**Use the documentation (optional):** Does creating a thread copy or transfer ownership of every object its start argument points to?

<details><summary>Compare your answer</summary>

No. The argument is a pointer value. The referenced storage needs a suitable lifetime and a documented ownership/synchronization contract.

</details>

Native source: `native/examples/threads-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=threads-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## Build it yourself

Compare joined results with a deterministic synchronized lost-update demonstration.

1. Run the supplied threads-1 and threads-2 examples in Browser Linux and explain which argument objects remain alive until the corresponding successful joins.
2. Run make example EXAMPLE=threads-3 CC=gcc. The same program executes both split and whole increment paths; repeat with CC=clang. Explain the output, not the scheduler order.
3. Edit increment from 1 to 2 using Run edited source in Linux; expect separate=2 whole=4 expected=4. Restore the starter.
4. Run make check-examples PART=8 in Browser Linux. Keep all synchronization; the logical lost-update model must never rely on an ordinary data race.

### Check your work

- Every worker uses its live argument; main reads result only after successful join.
- Both barrier and mutex objects are initialized before thread creation and destroyed only after both joins.
- Compare the split and whole results and distinguish a possible displayed ordering, actual joined output, and unmeasured parallel speedup.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=8
```

Chapter workspace command: `make chapter CHAPTER=threads`.

Generated from dist/part8.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/threads
