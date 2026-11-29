# Acquire/release through concrete examples

Complete Linux example, ready to edit and run in the browser terminal.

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

