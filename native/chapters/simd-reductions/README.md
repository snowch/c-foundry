# Chapter 48: Reductions and numeric order

Part 10: SIMD foundations in C. Teaching baseline: C17.

Unlike elementwise operations, reductions combine values across elements. Establish a scalar oracle and explicit numerical contract before grouping.

## Outcomes

- Widen integer inputs before accumulation.
- Represent empty and nonempty min/max results explicitly.
- Explain why floating-point grouping can change a rounded result.

## 48.1 Wide integer sum, minimum and maximum

A sum merges several elements into one value; a lane operation does not automatically define the accumulator width.

For this three-element fixture, uint64_t holds the sum of all uint32_t values. The same guarantee requires a count bound in general. Use a separate boolean result for an empty minimum or maximum instead of a sentinel that is also a valid value.

### main.c

```c
#include <stdint.h>
#include <inttypes.h>
#include <stdio.h>
#include <stddef.h>
#include <stdbool.h>

static bool reduce(const uint32_t *a, size_t n, uint64_t *sum,
                   uint32_t *lo, uint32_t *hi) {
    *sum = 0;
    if (!n) return false;
    *lo = *hi = a[0];
    for (size_t i = 0; i < n; ++i) {
        *sum += (uint64_t)a[i];
        if (a[i] < *lo) *lo = a[i];
        if (a[i] > *hi) *hi = a[i];
    }
    return true;
}
int main(void) {
    const uint32_t a[] = {UINT32_MAX, 1, UINT32_MAX};
    uint64_t sum;
    uint32_t lo = 77, hi = 77;
    bool has = reduce(a, 0, &sum, &lo, &hi);
    printf("empty=%d sum=%" PRIu64 " unchanged=%d\n", !has, sum, lo==77 && hi==77);
    has = reduce(a, 3, &sum, &lo, &hi);
    if (has) printf("sum=%" PRIu64 " min=%" PRIu32 " max=%" PRIu32 "\n", sum, lo, hi);
    return 0;
}
```

**Predict before running:** Predict the sum and extrema separately, including the empty contract.

Output:

```text
empty=1 sum=0 unchanged=1
sum=8589934591 min=1 max=4294967295
```

The two maxima contribute 8589934590; the middle value contributes 1. The empty path sets sum to zero and leaves the extrema outputs unchanged.

**Watch for:** Converting a narrow already-wrapped sum to uint64_t cannot recover lost high bits. For arbitrary lengths, check accumulator range before summing.

**Check:** What should the caller do with extrema when reduce returns false?

1. Treat them as zero
2. Ignore them; no extrema exist
3. Treat 77 as the minimum

<details><summary>Answer</summary>

Ignore them; no extrema exist. The false result explicitly indicates absent extrema.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-reductions/1). Change the middle 1 to 2. Predict sum=8589934592 min=2 max=4294967295.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: floating-point limits (included in the explanation above) — Find precision, exponent-range, and subnormal-support macros.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: floating-point limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/simd-reductions-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-reductions-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 48.2 Floating-point grouping and rounded results

Two parenthesizations of the same mathematical sum can round differently on real targets.

On an implementation with binary32 float and round-to-nearest ties-to-even, 16777216 is exactly representable but 16777217 rounds to 16777216. This example uses volatile float intermediate objects so each grouping stores its intermediate in float. It checks the target format and rounding mode indicator before showing a comparison. See [floating-point rounding](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/8).

### main.c

```c
#include <stdio.h>
#include <float.h>

int main(void) {
    if (FLT_RADIX != 2 || FLT_MANT_DIG != 24 || FLT_ROUNDS != 1) {
        puts("target outside example contract");
        return 0;
    }
    volatile float x = 16777216.0f;
    volatile float y = 1.0f;
    volatile float z = -16777216.0f;
    volatile float left = x + y;
    volatile float right = y + z;
    volatile float a = left + z;
    volatile float b = x + right;
    printf("left=%.0f right=%.0f\n", (double)a, (double)b);
    return 0;
}
```

**Predict before running:** On a binary32 ties-to-even target, predict the two displayed sums.

Output:

```text
left=0 right=1
```

The left intermediate rounds away the 1 before cancellation. The right intermediate is -16777215, exactly representable in binary32, so the final cancellation leaves 1. The format and rounding-mode guard checks radix, precision and rounding direction; the illustrated values assume ties-to-even, as on the tested targets.

**Watch for:** Do not use fast-math or claim a floating reduction is always associative. Preserve the accumulator’s stated order or specify a justified numerical tolerance.

**Check:** Can a regrouped floating reduction be assumed bitwise identical?

1. Yes
2. No

<details><summary>Answer</summary>

No. Rounding happens at intermediate operations, so regrouping can change the result.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-reductions/2). Change x to 8.0f and z to -8.0f. Predict left=1 right=1. Restore the original values.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: floating-point limits (included in the explanation above) — Find precision, exponent-range, and subnormal-support macros.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: floating-point limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

**Use the documentation (optional):** Why is the mathematical associative law not enough for float operands?

<details><summary>Compare your answer</summary>

Floating-point operations can round at intermediate steps, so different groupings can produce different rounded results on the same target.

</details>

Native source: `native/examples/simd-reductions-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-reductions-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Compare two grouping contracts with independent expected results.

1. Run the wide integer and grouping examples unchanged.
2. Add the empty input case to your own reduction tests.
3. In the floating example change x to 8.0f and z to -8.0f. Predict both groupings for the documented binary32 target.

### Check your work

- The wide unsigned sum is 8589934591.
- Empty has sum zero and no minimum or maximum.
- Floating output is labeled as an actual target observation; do not infer equality across arbitrary regrouping.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=simd-reductions-2
```

Chapter workspace command: `make chapter CHAPTER=simd-reductions`.

Generated from dist/part10.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/simd-reductions
