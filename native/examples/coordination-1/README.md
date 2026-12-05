# Mutexes and condition variables

Complete Linux example, ready to edit and run in the browser terminal.

## 45.1 Mutexes and condition variables

Start with one item and one condition variable instead of a full queue. The protected ready flag, not a notification itself, says when the item is available.

The worker holds gate and checks ready in a while loop. When false, it sets waiting under the same lock, broadcasts changed to release main's handshake wait, then pthread_cond_wait atomically releases gate while waiting and reacquires it before returning. main waits for waiting to become true; because main must acquire gate, the worker has entered its wait before main can publish payload=21 and ready=true. main signals and unlocks, the worker rechecks ready under gate and computes result=42. A wake alone cannot replace either predicate. Successful join orders the result read and permits destruction. In [the Part 8 logging exercise](https://snowch.github.io/c-foundry/#/reference/manual-attributes), the same ownership rule applies to a different invariant: a shared log record consists of prefix, message and newline, so every writer holds the same mutex across all three calls. The mutex controls interleaving, not whether a write succeeds or is durable. The reader inspects the log only after joining both writers.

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

pthread_mutex_t gate = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t changed = PTHREAD_COND_INITIALIZER;
bool waiting, ready;
int payload, result;

void *consume_one(void *unused) {
    (void)unused;
    CHECK(pthread_mutex_lock(&gate));
    while (!ready) {
        waiting = true;
        CHECK(pthread_cond_broadcast(&changed));
        CHECK(pthread_cond_wait(&changed, &gate));
    }
    result = payload * 2;
    CHECK(pthread_mutex_unlock(&gate));
    return NULL;
}

int main(void) {
    pthread_t consumer;
    CHECK(pthread_create(&consumer, NULL, consume_one, NULL));
    CHECK(pthread_mutex_lock(&gate));
    while (!waiting) CHECK(pthread_cond_wait(&changed, &gate));
    payload = 21;
    ready = true;
    CHECK(pthread_cond_signal(&changed));
    CHECK(pthread_mutex_unlock(&gate));
    CHECK(pthread_join(consumer, NULL));
    printf("wait_entered=%d result=%d\n", waiting, result);
    CHECK(pthread_cond_destroy(&changed));
    CHECK(pthread_mutex_destroy(&gate));
    return 0;
}
```

**Predict before running:** Repeat the publication example in your head with payload 9. Predict the result after ready becomes true under the lock. If changed signals while ready is still false, what must the worker do?

Output:

```text
wait_entered=1 result=42
```

waiting is a small demonstration handshake, separate from the ready predicate that protects the actual payload. Both threads use while, not if, because a wait may return without the predicate becoming true. The output proves the worker entered the waiting path and computed the supplied result; it does not measure wait time, wake count or fairness.

**One permitted handoff; ordering constraints, not a scheduler trace**

| Stage | Consumer | main |
| --- | --- | --- |
| Initial | ready=false, holds gate | waiting=false |
| Handshake | waiting=true; enters wait and releases gate | acquires gate, observes waiting |
| Publication | may wake, reacquires gate | payload=21; ready=true; signal; unlock |
| Completion | rechecks ready; result=42; returns | joins; reads result |

**Watch for:** Do not hold the mutex and busy-wait for a flag that another thread needs that mutex to change. Do not rely on a notification as a stored item. A nonzero pthread result terminates this small demonstration process; a production owner needs cleanup and cancellation policies.

**Check:** A consumer wakes, reacquires gate, and sees ready is false. The producer has not published payload 9. What is correct?

1. Double the current payload and publish 18
2. Assume a signal means the predicate is true
3. Wait again in the while loop; only consume after ready is true

<details><summary>Answer</summary>

Wait again in the while loop; only consume after ready is true. A wakeup is not publication. The worker rechecks the protected predicate while holding gate. Once payload 9 and ready are published and observed, the result is 18; no schedule is inferred.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux select native/examples/coordination-1/main.c. Change payload = 21 to payload = 12; run edited source: wait_entered=1 result=24. Keep both while loops and all synchronization. Explain why the ready flag, not waiting, permits the worker to consume.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

**Use the documentation (optional):** Why should a condition-variable wait be inside a loop that rechecks a predicate?

<details><summary>Compare your answer</summary>

A wakeup does not establish that the desired state currently holds. Recheck the shared predicate while holding the associated mutex; the wait releases and reacquires that mutex.

</details>

Native source: `native/examples/coordination-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=coordination-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

