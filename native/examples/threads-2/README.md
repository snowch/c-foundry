# Thread lifetimes and shared memory

Complete Linux example, ready to edit and run in the browser terminal.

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

