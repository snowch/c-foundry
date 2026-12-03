# Chapter 46: Performance experiments and correctness

Part 10: Performance engineering. Teaching baseline: C17.

Learn to separate equivalent logical work, synthetic sample models and actual timing. Establish correctness and bounds before comparing any performance.

## Outcomes

- Specify fixed input and independent result.
- Summarize repeated correct trials and variation.
- Reject invalid sizes and clock readings before publishing results.

## 46.1 Equivalent work before timing

Start with a hypothesis and a correctness contract. Two traversals of the same initialized matrix must visit the same elements and compute the same result.

Here the elements are the integers 1 through 12 in one flat row-major array. The row traversal varies the column inside each row; the column traversal varies the row inside each column. The index is r * COLS + c. Both loops count logical visits and sum the values in an unsigned type. This small fixed matrix fits that type. These counts are not clock readings, CPU instructions or cache misses. A performance comparison would keep input and outputs fixed, then vary only traversal order.

### main.c

```c
#include <stdio.h>
#include <stddef.h>
enum { ROWS = 3, COLS = 4 };
int main(void) {
    const unsigned a[ROWS * COLS] = {1,2,3,4,5,6,7,8,9,10,11,12};
    unsigned long row = 0, col = 0;
    size_t row_visits = 0, col_visits = 0;
    for (size_t r = 0; r < ROWS; ++r)
        for (size_t c = 0; c < COLS; ++c) {
            row += a[r * COLS + c];
            ++row_visits;
        }
    for (size_t c = 0; c < COLS; ++c)
        for (size_t r = 0; r < ROWS; ++r) {
            col += a[r * COLS + c];
            ++col_visits;
        }
    printf("row=%lu visits=%zu\n", row, row_visits);
    printf("column=%lu visits=%zu\n", col, col_visits);
    return 0;
}
```

**Predict before running:** Predict both sums and visit counts. Which traversal touches adjacent unsigned objects consecutively?

Output:

```text
row=78 visits=12
column=78 visits=12
```

Summing the literal values gives 78. Each traversal visits 12 positions. The traversal order changes addresses visited consecutively, not the result. The independent expected value is 78, rather than merely checking that the two implementations agree.

**Fixed input: logical rows, not a physical cache layout**

| Row | Column 0 | Column 1 | Column 2 | Column 3 |
| --- | --- | --- | --- | --- |
| 0 | 1 | 2 | 3 | 4 |
| 1 | 5 | 6 | 7 | 8 |
| 2 | 9 | 10 | 11 | 12 |

**Watch for:** An equal sum and count are necessary here but not sufficient for arbitrary data: two wrong permutations could share them. Validate exact coordinates separately in the locality chapter. Do not infer measured speed from this output.

**Check:** What can these outputs establish?

1. A logical result and visit count for the fixture
2. Measured cache misses
3. A guaranteed native speedup

<details><summary>Answer</summary>

A logical result and visit count for the fixture. The program does not read a clock or a hardware event counter.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-method/1). Change the last 12 to 20. Predict both sums 86 and both visit counts 12 before running. Then restore.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/perf-method-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-method-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 46.2 Verify repeated trials

Check every trial before comparing durations. Repeated trials expose variation instead of turning a single observation into a claim.

These are fixed illustrative records, not measured data. The verifier checks a required trial count, each checksum, and each visit count. Only after correctness succeeds does it summarize elapsed units. Sort the small three-element copied set and report the median and range. In an actual experiment, collect independent warm-ups separately, alternate run order, record input and configuration, and retain all samples. A faster wrong result must be rejected, not ranked.

### main.c

```c
#include <stdio.h>
#include <stddef.h>
#include <stdbool.h>
typedef struct { unsigned sum, visits, ticks; } Trial;
static bool summarize(const Trial *t, size_t n,
                      unsigned *middle, unsigned *span) {
    if (n != 3) return false;
    unsigned samples[3];
    for (size_t i = 0; i < n; ++i) {
        if (t[i].sum != 15 || t[i].visits != 5) return false;
        samples[i] = t[i].ticks;
    }
    for (size_t i = 1; i < n; ++i)
        for (size_t j = i; j > 0 && samples[j] < samples[j-1]; --j) {
            unsigned x = samples[j]; samples[j] = samples[j-1]; samples[j-1] = x;
        }
    *middle = samples[1];
    *span = samples[2] - samples[0];
    return true;
}
int main(void) {
    Trial t[] = {{15,5,8},{15,5,2},{15,5,5}};
    unsigned middle = 99, span = 99;
    bool ok = summarize(t, 3, &middle, &span);
    printf("illustrative valid=%d median=%u range=%u\n", ok, middle, span);
    t[1].sum = 14; t[1].ticks = 1;
    ok = summarize(t, 3, &middle, &span);
    printf("wrong result accepted=%d retained=%u,%u\n", ok, middle, span);
    ok = summarize(t, 2, &middle, &span);
    printf("wrong trial count accepted=%d\n", ok);
    return 0;
}
```

**Predict before running:** Predict the median and range, then predict what happens to the output arguments on rejection.

Output:

```text
illustrative valid=1 median=5 range=6
wrong result accepted=0 retained=5,6
wrong trial count accepted=0
```

The sorted illustrative samples are 2,5,8. The median is 5 and range 6. The second invocation rejects a wrong checksum despite the smaller tick value; the output arguments remain unchanged. The third rejects two records.

**Watch for:** Do not report these invented ticks as measurements. Never omit a slow correct trial simply to improve a result.

**Check:** What should happen when a faster trial produces an incorrect checksum?

1. Include it as the best trial
2. Reject the comparison
3. Replace the checksum with the expected value

<details><summary>Answer</summary>

Reject the comparison. Only equivalent correct work is eligible for measurement comparison.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-method/2). Change the first sample's 8 to 11. Predict median 5, range 9; the rejected results preserve those values.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/perf-method-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-method-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 46.3 Sizes and clock boundaries

Validate the problem size and the clock contract before any measurement. A zero interval is a resolution limitation, not proof of instant work.

Use division before multiplication to detect an unrepresentable extent. A zero dimension means zero logical elements. The elapsed helper accepts two synthetic unsigned timestamps and a success indicator, rejects failed or decreasing reads, and only then subtracts. A live host adapter uses a monotonic clock and checks each return; this example deliberately does not access a hardware timer. Before allocating actual buffers, also check element-count times sizeof(element).

### main.c

```c
#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <stdbool.h>
static bool extent(size_t rows, size_t cols, size_t *out) {
    if (cols != 0 && rows > SIZE_MAX / cols) return false;
    *out = rows * cols;
    return true;
}
static bool elapsed(bool clock_ok, unsigned start, unsigned end,
                    unsigned *out) {
    if (!clock_ok || end < start) return false;
    *out = end - start;
    return true;
}
int main(void) {
    size_t n = 99;
    bool ok = extent(3, 4, &n);
    printf("extent=%d size=%zu\n", ok, n);
    ok = extent(SIZE_MAX, 2, &n);
    printf("overflow=%d retained=%zu\n", ok, n);
    ok = extent(0, 4, &n);
    printf("empty=%d size=%zu\n", ok, n);
    unsigned dt = 99;
    ok = elapsed(true, 10, 15, &dt);
    printf("elapsed=%d ticks=%u\n", ok, dt);
    ok = elapsed(true, 15, 10, &dt);
    printf("reversed=%d retained=%u\n", ok, dt);
    ok = elapsed(false, 10, 20, &dt);
    printf("failed=%d retained=%u\n", ok, dt);
    ok = elapsed(true, 10, 10, &dt);
    printf("zero=%d ticks=%u\n", ok, dt);
    return 0;
}
```

**Predict before running:** Predict the overflow and reversed cases, then explain the zero interval.

Output:

```text
extent=1 size=12
overflow=0 retained=12
empty=1 size=0
elapsed=1 ticks=5
reversed=0 retained=5
failed=0 retained=5
zero=1 ticks=0
```

The overflow case is rejected before multiplication. Decreasing and failed readings do not publish an interval; equal timestamps are allowed. A duration of zero cannot serve as a denominator for a rate.

**Watch for:** Never do the overflow-prone multiplication first. Wall-clock time can change; clock choice and resolution must be documented. The synthetic timestamps are not real timing evidence.

**Check:** What can a zero measured interval establish?

1. An infinitely fast implementation
2. The work took exactly no time
3. No positive duration was resolved by this observation

<details><summary>Answer</summary>

No positive duration was resolved by this observation. A clock may be too coarse to resolve a small interval; a rate requiring a positive duration is unavailable.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-method/3). Change the positive end from 15 to 18. Confirm 8 ticks and 8 retained on both rejected readings.

**Extend the example:** On a native POSIX host, the separate performance harness uses CLOCK_MONOTONIC only after verifying a real supported adapter. Run python3 tools/check_performance.py --compiler gcc --measure. Report the clock and samples; Browser Linux and the inline runner are not physical-native timing evidence.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

**Use the documentation (optional):** Why check a size bound before multiplication?

<details><summary>Compare your answer</summary>

An unrepresentable unsigned product wraps; checking before multiplication prevents using a smaller invalid extent.

</details>

Native source: `native/examples/perf-method-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-method-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Design a reproducible scan comparison.

1. Run the original row and column traversal; change the last value and calculate the result independently.
2. Change one illustrative sample and explain why wrong work cannot win.
3. Predict zero and reversed-clock cases; describe which timing evidence is real.

### Check your work

- Both traversals have complete logical counts and independent checksums.
- A failed result or impossible clock does not publish a sample.
- Explain why zero elapsed does not imply instant work.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=perf-method-3
```

Chapter workspace command: `make chapter CHAPTER=perf-method`.

Generated from dist/part11.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/perf-method
