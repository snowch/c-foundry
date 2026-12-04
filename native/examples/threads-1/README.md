# Concurrency versus parallelism

Complete Linux example, ready to edit and run in the browser terminal.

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

