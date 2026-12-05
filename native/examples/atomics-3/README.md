# Acquire/release through concrete examples

Complete Linux example, ready to edit and run in the browser terminal.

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

