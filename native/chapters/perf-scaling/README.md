# Chapter 54: Parallel scaling and work partitioning

Part 10: Performance engineering. Teaching baseline: C17.

Separate ideal scaling from actual equal-work threaded execution; verify worker ownership, partial failure and placement limits.

## Outcomes

- Calculate Amdahl speedup as an exact fraction.
- Partition work without gaps or duplicates; handle more workers than items.
- Use actual POSIX join and shared/local accumulation evidence, distinguish placement models from measured topology.

## 54.1 Amdahl and fixed work

Even ideal parallel work leaves a serial fraction that does not speed up.

Amdahl's bound assumes fixed total work, a serial fraction s, and perfect parallel scaling of the remaining work over p workers, without overhead. The modeled speedup is 1/(s+(1-s)/p). For s=1/4, the exact fraction is 4p/(p+3). The C example prints rational values for bounded worker counts instead of measured seconds.

### main.c

```c
#include <stdio.h>
#include <stdbool.h>
static bool speed(unsigned p, unsigned *num, unsigned *den) {
    if (p==0 || p>16) return false;
    *num=4*p;
    *den=p+3;
    return true;
}
int main(void) {
    const unsigned workers[]={1,2,4,8};
    unsigned num=0,den=0;
    for (unsigned i=0;i<4;++i) {
        if (!speed(workers[i],&num,&den)) return 1;
        printf("modeled p=%u speedup=%u/%u\n",workers[i],num,den);
    }
    bool ok=speed(0,&num,&den);
    printf("invalid=%d retained=%u/%u\n",ok,num,den);
    return 0;
}
```

**Predict before running:** Compute the numerator and denominator for p=2 and p=8 before running.

Output:

```text
modeled p=1 speedup=4/4
modeled p=2 speedup=8/5
modeled p=4 speedup=16/7
modeled p=8 speedup=32/11
invalid=0 retained=32/11
```

One worker yields speedup one; two yields 1.6; four about 2.29; eight about 2.91. Even as p increases without limit, the ideal model is bounded by 4. Rejection leaves both parts of the last fraction unchanged.

**Fixed-work ideal model, not elapsed measurements**

| Workers | Exact speedup | Approximate |
| --- | --- | --- |
| 1 | 4/4 | 1.00 |
| 2 | 8/5 | 1.60 |
| 4 | 16/7 | 2.29 |
| 8 | 32/11 | 2.91 |
| 16 | 64/19 | 3.37 |

**Watch for:** Concurrency is not guaranteed physical parallelism. Real workers may share execution resources, contend for locks or memory bandwidth, and have setup costs. Do not treat modeled ratios as measured speedup or infer topology.

**Check:** Why does doubling workers not double the modeled speedup?

1. The fixed serial fraction remains
2. The C compiler always disables threading
3. The fixed input shrinks

<details><summary>Answer</summary>

The fixed serial fraction remains. The serial term remains even in the idealized model.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-scaling/1). Change the last worker count 8 to 16. Predict 64/19 and the retained fraction for invalid p=0.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)
- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/perf-scaling-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-scaling-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 54.2 Partition workers and verify ownership

Equal work requires complete worker partitions and independent results before comparing shared locks and local accumulation.

Split n elements into p half-open ranges [start,end). Each gets n/p elements plus one for the first n%p workers. The portable C fixture executes these logical ranges sequentially, not concurrently. In a real POSIX version each worker owns its result; read it only after a successful join. A shared-lock version protects the shared accumulation. Compare equal inputs and verify each result, not just an aggregate. Review [the mutex predicate and ownership](https://snowch.github.io/c-foundry/#/chapter/coordination/1) and the [multicore placement models](https://snowch.github.io/c-foundry/#/architecture/multicore) before interpreting contention or first-touch hypotheses.

### main.c

```c
#include <stdio.h>
#include <stddef.h>
#include <stdbool.h>
static bool run(size_t n,size_t p) {
    if(n>23 || p==0 || p>8)return false;
    size_t q=n/p,r=n%p,visits=0;
    unsigned sum=0;
    for(size_t i=0;i<p;++i){
        size_t b=i*q+(i<r?i:r), e=b+q+(i<r);
        unsigned local=0;
        for(size_t k=b;k<e;++k)local+=(unsigned)(k+1);
        visits+=e-b;sum+=local;
        printf("worker=%zu range=%zu..%zu visits=%zu sum=%u\n",i,b,e,e-b,local);
    }
    printf("total visits=%zu sum=%u\n",visits,sum);
    return true;
}
int main(void){
    if(!run(23,4))return 1;
    printf("zero workers rejected=%d\n",!run(23,0));
    return 0;
}
```

**Predict before running:** Predict the last range and whole sum; why does its length differ?

Output:

```text
worker=0 range=0..6 visits=6 sum=21
worker=1 range=6..12 visits=6 sum=57
worker=2 range=12..18 visits=6 sum=93
worker=3 range=18..23 visits=5 sum=105
total visits=23 sum=276
zero workers rejected=1
```

Three ranges have six items, one has five. The independent inclusive arithmetic sum 1+...+23 is 276; the four half-open ranges exactly cover indices 0 through 22. A zero worker count rejects before dividing.

**Logical partition, executed sequentially in this portable example**

| Worker | Half-open range | Visits | Sum |
| --- | --- | --- | --- |
| 0 | [0,6) | 6 | 21 |
| 1 | [6,12) | 6 | 57 |
| 2 | [12,18) | 6 | 93 |
| 3 | [18,23) | 5 | 105 |

**Watch for:** Different objects can still share a hardware cache line. False sharing and NUMA first-touch are hypotheses that depend on real layout and platform topology, not a reason to guess a cache-line size. Do not deliberately race on shared data. An actual thread creation failure must join already started threads before returning.

**Check:** Before comparing lock-based and local-worker aggregation, what must agree?

1. Only elapsed time
2. Each range, complete results, and total work
3. Only the number of workers

<details><summary>Answer</summary>

Each range, complete results, and total work. Equal verified work is necessary; a missed or duplicated range may change apparent performance.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-scaling/2). Change only run(23,4) to run(23,3). Predict [0,8), [8,16), [16,23) and sums 36,100,140; total remains 276.

**Extend the example:** On a native POSIX host run python3 tools/check_performance_d2.py --compiler gcc --threads. Inspect actual independent range totals, locked versus local correctness and controlled partial-start cleanup; do not infer physical parallelism from an emulator. For optional native elapsed samples, add --measure-threads on the supported host. The interval includes mutex setup, thread creation and joins; retain all samples, report median/range, and do not infer physical placement or a speed threshold.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: C11 concurrency (included in the explanation above) — Check thread creation, joining, mutexes, and optional implementation support.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: C11 concurrency](https://en.cppreference.com/w/c/thread.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

**Use the documentation (optional):** Does a half-open range include its end index?

<details><summary>Compare your answer</summary>

No. Use the start inclusive and end exclusive to partition without overlaps.

</details>

Native source: `native/examples/perf-scaling-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-scaling-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Validate equal fixed-work parallel candidates before timing or interpreting placement.

1. Run the fixed rational and partition C fixtures; edit workers and predict novel ranges.
2. On a POSIX host use the actual threaded checker; inspect each worker result and controlled partial-start cleanup.

### Check your work

- Verify exact independent ranges and totals including empty/partial cases.
- No physical throughput, cache-line or NUMA claims without supported evidence.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=perf-scaling-2
```

Chapter workspace command: `make chapter CHAPTER=perf-scaling`.

Generated from dist/part11.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/perf-scaling
