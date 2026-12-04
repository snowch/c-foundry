# Chapter 57: Arithmetic intensity and resource bounds

Part 10: Performance engineering. Teaching baseline: C17.

Use explicitly stated operation and payload-byte models to interpret resource limits and connect later TinyDB scans.

## Outcomes

- Compute intensity and a modeled Roofline bound.
- Separate logical payload from actual traffic and instructions.
- Distinguish different workloads from equivalent benchmark candidates.

## 57.1 A synthetic Roofline bound

Arithmetic intensity describes the amount of modeled work relative to a stated byte count.

For a modeled peak of eight operations per time unit and bandwidth of four bytes per time unit, the Roofline upper bound is min(peak, bandwidth × operations/bytes). These fixed values are synthetic, not advertised hardware capacities. A zero byte denominator makes this particular intensity model unavailable; do not divide by it. The model neither predicts actual cache traffic nor a measured speed.

### main.c

```c
#include <stdio.h>
#include <stdbool.h>
static bool roof(unsigned ops,unsigned bytes,double *intensity,double *bound) {
    if(!bytes)return false;
    double i=(double)ops/bytes;
    double memory=4*i;
    *intensity=i;
    *bound=memory<8?memory:8;
    return true;
}
int main(void){
    double i=0,b=0;
    bool ok=roof(16,64,&i,&b);
    printf("synthetic low=%d intensity=%.2f bound=%.2f\n",ok,i,b);
    ok=roof(128,64,&i,&b);
    printf("synthetic high=%d intensity=%.2f bound=%.2f\n",ok,i,b);
    ok=roof(16,0,&i,&b);
    printf("zero bytes=%d retained=%.2f/%.2f\n",ok,i,b);
    return 0;
}
```

**Predict before running:** Predict both intensity values and bounds.

Output:

```text
synthetic low=1 intensity=0.25 bound=1.00
synthetic high=1 intensity=2.00 bound=8.00
zero bytes=0 retained=2.00/8.00
```

16/64=0.25 operations per byte; four bytes/unit times 0.25 is one operation/unit. 128/64=2, so the memory bound is eight and the compute bound is eight. The minimum is the modeled upper bound.

**Synthetic Roofline inputs and bounds**

| Operations | Bytes | Intensity | Memory bound | Final bound |
| --- | --- | --- | --- | --- |
| 16 | 64 | 1/4 | 1 | 1 |
| 32 | 64 | 1/2 | 2 | 2 |
| 128 | 64 | 2 | 8 | 8 |

**Watch for:** Do not use max of the two bounds, or equate a logical byte count with actual hardware traffic. A different operation definition changes intensity; always state it. A zero-byte case is not infinite measured performance.

**Check:** Which expression gives this modeled upper bound?

1. max(peak, bandwidth × intensity)
2. min(peak, bandwidth × intensity)
3. peak + bandwidth

<details><summary>Answer</summary>

min(peak, bandwidth × intensity). Both capacity constraints must hold at the same time.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-intensity/1). Change only roof(16,64...) to roof(32,64...). Predict intensity 0.50 and bound 2.00.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/perf-intensity-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-intensity-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 57.2 Logical operations and payload bytes

Count logical operations and requested bytes explicitly before asking a profiler about physical traffic.

The two defined C expressions do different work and have different results. For each four-octet uint32_t input and output, count eight logical payload bytes (one input and one output). Count a multiply and addition as two operations for the first expression, four for the second. These are source-level counts, not executed instructions, cache line transfers, or a fair speed comparison between different results. Revisit [the verified locality traversal](https://snowch.github.io/c-foundry/#/chapter/perf-locality/1); the later [richer query scans](https://snowch.github.io/c-foundry/#/chapter/richer-queries/1) should count actual payload and useful results before optional hardware evidence.

### main.c

```c
#include <stdio.h>
#include <stdint.h>
#include <inttypes.h>
#include <stddef.h>
int main(void){
    const uint32_t a[]={1,2,3,4};
    uint32_t low[4],high[4];
    size_t low_ops=0,high_ops=0,bytes=0;
    for(size_t i=0;i<4;++i){
        uint32_t x=a[i];
        low[i]=x*2+1;
        high[i]=(x*2+1)*3+2;
        low_ops+=2;high_ops+=4;
        bytes+=8;
    }
    uint32_t ls=0,hs=0;
    for(size_t i=0;i<4;++i){ls+=low[i];hs+=high[i];}
    printf("low sum=%" PRIu32 " ops=%zu model bytes=%zu\n",ls,low_ops,bytes);
    printf("high sum=%" PRIu32 " ops=%zu model bytes=%zu\n",hs,high_ops,bytes);
    return 0;
}
```

**Predict before running:** Calculate both independent sums and intensities before running.

Output:

```text
low sum=24 ops=8 model bytes=32
high sum=80 ops=16 model bytes=32
```

The low outputs are 3,5,7,9; the high outputs are 11,17,23,29. Model intensity is 8/32=1/4 and 16/32=1/2. Counts exclude initialization and reporting, and the logical bytes refer to each expression separately.

**Watch for:** A uint32_t has 32 value bits when supplied; this byte model explicitly uses eight-bit octets, not sizeof or a measured transfer. Optimizer choices, register reuse, padding and cache write policies can change actual instruction and memory traffic. Different outputs are not equivalent benchmark work.

**Check:** Which byte count is actually established by this C fixture?

1. Measured cache line traffic
2. The stated logical input/output payload model
3. The exact host memory bandwidth

<details><summary>Answer</summary>

The stated logical input/output payload model. The count follows the assumed payload contract, not a hardware event.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-intensity/2). Change only the last input 4 to 5. Predict low sum 26 and high sum 86, with unchanged operation and model-byte counts.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

**Use the documentation (optional):** Does uint32_t imply the actual hardware transfers four octets per expression?

<details><summary>Compare your answer</summary>

No. It specifies a value representation when provided, not the number of physical memory transactions.

</details>

Native source: `native/examples/perf-intensity-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-intensity-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Explain two intensity cases and state why actual query workload and traffic need independent evidence.

1. Run both complete C fixtures and predict edited results.
2. Relate the logical byte model to a copied-column scan without claiming measured traffic.

### Check your work

- Check both exact bounds, invalid denominator retention and independent sums.
- Keep modeled and measured quantities separate.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=perf-intensity-2
```

Chapter workspace command: `make chapter CHAPTER=perf-intensity`.

Generated from dist/part11.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/perf-intensity
