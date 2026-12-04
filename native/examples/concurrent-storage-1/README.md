# C11 threading facilities versus POSIX threads

Complete Linux example, ready to edit and run in the browser terminal.

## 46.1 C11 threading facilities versus POSIX threads

C11 threads and POSIX threads are separate APIs with different names and availability rules. Choose an adapter boundary rather than mixing their handles.

The ISO C threads.h facility is not guaranteed on every C17 implementation. The feature guard checks the declared absence; successful compilation, linking and execution of this exact native example establish actual support on the tested target. thrd_create/thrd_join use thrd_t and thrd_success; the standard worker returns int. POSIX uses pthread_t, zero success and a void * worker return. These handle types and entry-point signatures are not interchangeable. The [printf(3) ATTRIBUTES](https://snowch.github.io/c-foundry/#/manual/printf.3/ATTRIBUTES) row describes a Linux implementation contract (MT-Safe locale), not a C11 or POSIX thread-creation guarantee. The Part 8 [attributes(7) course note](https://snowch.github.io/c-foundry/#/reference/manual-attributes) explains separately owned buffers and a synchronized complete record. Review Chapter 33 [locale and encoding](https://snowch.github.io/c-foundry/#/chapter/portable-c/7); do not change global locale during worker execution. The optional owner-log experiment in lesson 3 uses actual POSIX queue and table sources and -pthread.

### main.c

```c
#include <stdio.h>
#if defined(__STDC_NO_THREADS__)
#error "C11 threads required for this example"
#endif
#include <threads.h>

int standard_worker(void *unused) {
    (void)unused;
    return 42;
}
int main(void) {
    thrd_t thread;
    int result = 0;
    if (thrd_create(&thread, standard_worker, NULL) != thrd_success) return 1;
    if (thrd_join(thread, &result) != thrd_success) return 1;
    printf("joined_result=%d\n", result);
    return 0;
}
```

Output:

```text
joined_result=42
```

thrd_create starts the standard_worker, thrd_join waits for completion and stores its int return in result; the actual program prints 42. Both operations are checked independently.

**Separate interfaces, not interchangeable handles**

| Operation | ISO C threads | POSIX threads |
| --- | --- | --- |
| Handle | thrd_t | pthread_t |
| Create | thrd_create | pthread_create |
| Join | thrd_join | pthread_join |
| Worker return | int | void * |
| Success | thrd_success | 0 |

**Watch for:** A language-version macro alone does not guarantee that an optional threading library is present.

**Check:** May pthread_t and thrd_t be assumed interchangeable?

1. No
2. Yes

<details><summary>Answer</summary>

No. They belong to distinct APIs and contracts.

</details>

**Try:** Edit the example in Browser Linux.  Save a copy of your current draft before restoring or editing, and paste it back when finished. In Browser Linux select native/examples/concurrent-storage-1/main.c. Change return 42 to 17 in standard_worker. Run edited source: joined_result=17. Point to the result output parameter. Repeat the original native example with CC=gcc and CC=clang; report each actual result, not blanket API availability.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.
- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)

Native source: `native/examples/concurrent-storage-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=concurrent-storage-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

