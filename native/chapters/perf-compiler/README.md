# Chapter 56: Compiler effects and measurement

Part 10: Performance engineering. Teaching baseline: C17.

Connect the compiler optimization options to the actual observable results and compiler-produced evidence. Keep setup and reporting out of an optional native timed interval.

## Outcomes

- Compare equivalent defined C loops.
- Inspect actual O0/O2/O3 compiler listings and run each.
- Use a separate kernel and verify results rather than claiming every operation executed.

## 56.1 Compare equivalent C reductions

The C abstract machine specifies the result, not the instructions used to obtain it. Compare an ordinary reduction and a pairwise-unrolled form.

Both loops consume all five elements, using a wide unsigned accumulator and a bound test on remaining elements. The second uses two independent accumulators and a scalar tail. Inspect actual compiler listings at O0, O2 and O3 on a named target; the emitted instructions depend on compiler, flags and target. Inlining, unrolling or vectorization are possible transformations, not guarantees. Inspect and execute the same source with each flags set.

### main.c

```c
#include <stdint.h>
#include <stddef.h>
#include <inttypes.h>
#include <stdio.h>
uint64_t ordinary(const uint32_t *a, size_t n) {
    uint64_t sum = 0;
    for (size_t i = 0; i < n; ++i) sum += a[i];
    return sum;
}
uint64_t pairs(const uint32_t *a, size_t n) {
    uint64_t x = 0, y = 0;
    size_t i = 0;
    while (n - i >= 2) { x += a[i]; y += a[i+1]; i += 2; }
    if (i < n) x += a[i];
    return x + y;
}
int main(void) {
    const uint32_t a[] = {1,2,3,4,5};
    printf("ordinary=%" PRIu64 " pairs=%" PRIu64 "\n", ordinary(a,5), pairs(a,5));
    printf("empty=%" PRIu64 " singleton=%" PRIu64 "\n", pairs(a,0), pairs(a,1));
    return 0;
}
```

**Predict before running:** Predict all four results; identify the tail in the five-element input.

Output:

```text
ordinary=15 pairs=15
empty=0 singleton=1
```

The pair loop consumes 1,2 then 3,4, leaving 5 for the tail. The two accumulators combine to 15. The one-element and empty cases run without reading extra elements.

**Watch for:** Changing grouping of floating-point or overflowing signed operations can change the C contract; this bounded unsigned sum avoids that problem. Even identical listings are not timing results.

**Check:** Does the pairwise C loop guarantee vector instructions?

1. Yes on every compiler
2. Only the actual compiled listing identifies emitted instructions
3. Yes whenever the count is odd

<details><summary>Answer</summary>

Only the actual compiled listing identifies emitted instructions. Instruction selection is an implementation decision and must be inspected rather than assumed.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-compiler/1). Change the first element from 1 to 7. Predict sums 21 and singleton 7. Compare actual O0/O2/O3 using the separate native checker.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: warning options (included in the explanation above) — Look up a diagnostic option and the conditions it reports.
- Course notes: compilation stages (included in the explanation above) — Compare preprocessing, compilation, assembly, and linking; inspect -E, -S, and -c.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [GCC manual: warning options](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)
- [GCC manual: compilation stages](https://gcc.gnu.org/onlinedocs/gcc/Overall-Options.html)

**Use the documentation (optional):** Does the C language require the source loop to execute as written?

<details><summary>Compare your answer</summary>

No. The implementation may transform defined code while preserving its required observable behavior.

</details>

Native source: `native/examples/perf-compiler-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-compiler-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 56.2 Keep measured work observable: LTO evidence

Use a reproducible nontrivial input and an independent checksum before timing. Do not measure setup, printing or an optimized-away calculation.

Generate N values with value i modulo 97. For N = 33153, there are 341 full cycles of 0 through 96 and 76 remaining values. The independent arithmetic checksum is 341 × 4656 + 2850 = 1590546. The test harness should compile the kernel in a separate translation unit without LTO, verify each result outside the timed interval, and keep allocation and initialization outside that interval. Even then, inspect actual compiler behavior and avoid claiming that volatile serializes a processor.

### main.c

```c
#include <stdint.h>
#include <inttypes.h>
#include <stddef.h>
#include <stdio.h>
enum { N = 257 * 129 };
int main(void) {
    static uint32_t values[N];
    const unsigned seed = 0;
    for (size_t i = 0; i < N; ++i) values[i] = (uint32_t)((i + seed) % 97);
    uint64_t sum = 0;
    for (size_t i = 0; i < N; ++i) sum += values[i];
    printf("seed=%u visits=%zu sum=%" PRIu64 "\n", seed, (size_t)N, sum);
    return 0;
}
```

**Predict before running:** Compute the independent checksum; changing the seed by one changes each complete cycle by zero and the partial cycle by 76.

Output:

```text
seed=0 visits=33153 sum=1590546
```

The full cycles sum to 341 times 96 × 97 / 2. The remaining 76 elements sum to 75 × 76 / 2. The output gives the result and intended logical visits, not elapsed time. The native checker uses an independently compiled caller and the closed-form oracle.

**Watch for:** Do not time a compiler invocation as if it were the kernel. LTO may change link-time optimization; compare it as a separate experiment, with the actual flags and lists recorded.

**Check:** The checked original result is identical with and without LTO, but linked main now passes constants to printf instead of calling the kernel. What is established?

1. A guaranteed speedup on every CPU
2. The observed linked implementation changed while preserving the checked result
3. That both versions executed the same instructions

<details><summary>Answer</summary>

The observed linked implementation changed while preserving the checked result. The actual linked disassembly is evidence of changed code, not a latency observation.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-compiler/2). Change seed to 1 and predict sum 1590622 with visits unchanged.

**Extend the example:** Use python3 tools/check_performance.py --compiler gcc for actual original, edited and independent reference fixtures at O0/O2/O3. To opt into native POSIX elapsed samples, add --measure. Compiler diagnostics and listings identify emitted code for a particular build, not dynamic CPU events. Separate linked-code exercise: run python3 tools/check_performance_depth.py --lto --evidence-dir /tmp/lto-evidence on a supported compiler/linker. Compare identical separate translation units at -O2 and -O2 -flto (both compile and link). Predict after=17 stored=17 sum=10; change the final 4 to 9 and predict sum=15. The linked main and symbols may reveal eliminated calls or constant results; neither proves speed. The omitted-fourth-element mutant returns 9 rather than 10 and must fail both builds. Unsupported LTO is a skip, not a result.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: warning options (included in the explanation above) — Look up a diagnostic option and the conditions it reports.
- Course notes: compilation stages (included in the explanation above) — Compare preprocessing, compilation, assembly, and linking; inspect -E, -S, and -c.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [GCC manual: warning options](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)
- [GCC manual: compilation stages](https://gcc.gnu.org/onlinedocs/gcc/Overall-Options.html)

Native source: `native/examples/perf-compiler-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-compiler-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Compare actual compiler choices without changing the result contract.

1. Run the ordinary and pairwise reductions and edited input.
2. Compute the independent closed-form checksum for the large initialized input, then edit the seed.
3. Run python3 tools/check_performance.py --compiler gcc on a native compiler; repeat with clang where available. Record actual compiler, target, flags, diagnostic and output. Use --measure only on a supported native POSIX host.
4. Run the separate optional LTO comparison in tools/check_performance_depth.py; inspect actual linked symbols and main, or record an unsupported toolchain.

### Check your work

- Check full values, all expected counts and empty/singleton behavior.
- No speed assertion is inferred from the listing.
- No timing comparison includes setup or wrong work.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=perf-compiler-2
```

Chapter workspace command: `make chapter CHAPTER=perf-compiler`.

Generated from dist/part11.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/perf-compiler
