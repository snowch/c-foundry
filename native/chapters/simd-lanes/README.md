# Chapter 45: SIMD lanes and arithmetic

Part 10: SIMD foundations in C. Teaching baseline: C17.

Begin with the observable C result before discussing packed machine instructions. Relate independent array elements to a modeled batch of lanes.

## Outcomes

- Trace independent elements through a fixed-width lane model.
- Explain modulo arithmetic without relying on signed overflow.
- Check empty, short, exact-width and leftover batches.

## 45.1 Independent lanes and unsigned wrap

A SIMD instruction can apply one operation to several independent data elements. Start with a portable C loop and the five-element case.

The scalar reference uses `uint32_t` (exactly 32 value bits where provided). A lane is one element in a packed operation, not a thread or a core. The modeled width is four elements; the fifth element still needs a result. A conversion to uint32_t keeps the low 32 bits. See [unsigned arithmetic](https://snowch.github.io/c-foundry/#/chapter/values/5) and [the architecture SIMD model](https://snowch.github.io/c-foundry/#/architecture/simd).

### main.c

```c
#include <stdint.h>
#include <inttypes.h>
#include <stdio.h>
#include <stddef.h>

int main(void) {
    const uint32_t a[] = {UINT32_MAX, 0, 7, 9, 1};
    const uint32_t b[] = {2, 0, 3, UINT32_MAX, 5};
    const size_t n = sizeof a / sizeof a[0];
    for (size_t i = 0; i < n; ++i) {
        uint32_t sum = (uint32_t)((uint64_t)a[i] + b[i]);
        printf("%s%" PRIu32, i ? "," : "", sum);
    }
    puts("");
    return 0;
}
```

**Predict before running:** Predict all five results, including the first and fourth conversions.

Output:

```text
1,0,10,8,6
```

Each addition is widened before the sum, then converted to the 32-bit unsigned result. The first sum is 4294967297, which becomes 1; the fourth becomes 8. The scalar loop defines the reference, regardless of the compiler lowering.

**Modeled lanes, width four (not a hardware measurement)**

| Position | A | B | Low 32 bits |
| --- | --- | --- | --- |
| 0 | 4294967295 | 2 | 1 |
| 1 | 0 | 0 | 0 |
| 2 | 7 | 3 | 10 |
| 3 | 9 | 4294967295 | 8 |
| tail 4 | 1 | 5 | 6 |

**Watch for:** Do not transfer modulo behavior to signed overflow, which is undefined in C. Do not assume the CPU actually used a packed instruction.

**Check:** Which lane depends on an earlier lane result?

1. None
2. The fifth
3. Every lane

<details><summary>Answer</summary>

None. Each result reads only the input pair at the same index.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-lanes/1). Change the first 2 in b to 1. Predict 0,0,10,8,6 and run. Then restore the starter.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.
- Course notes: conversions (included in the explanation above) — Check integer promotions, usual arithmetic conversions, and narrowing.

**Optional further reading (internet required):**

- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)
- [C reference: conversions](https://en.cppreference.com/w/c/language/conversion.html)

**Use the documentation (optional):** What does the exact-width unsigned type guarantee?

<details><summary>Compare your answer</summary>

When uint32_t is provided, it has exactly 32 value bits; conversion to that type gives the value modulo 2 to the power of 32.

</details>

Native source: `native/examples/simd-lanes-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-lanes-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 45.2 Batch widths and leftover elements

Changing a modeled lane width changes the partition, not the elementwise arithmetic.

Use a positive width and compute how many elements remain before deciding whether a complete batch fits. The final scalar loop handles a leftover suffix. This is a portable loop, not an intrinsic or a promise of vector instructions.

### main.c

```c
#include <stdint.h>
#include <inttypes.h>
#include <stdio.h>
#include <stddef.h>

static void add(const uint32_t *a, const uint32_t *b,
                uint32_t *out, size_t n, size_t width) {
    size_t i = 0;
    while (n - i >= width) {
        for (size_t k = 0; k < width; ++k)
            out[i+k] = (uint32_t)((uint64_t)a[i+k] + b[i+k]);
        i += width;
    }
    for (; i < n; ++i)
        out[i] = (uint32_t)((uint64_t)a[i] + b[i]);
}
int main(void) {
    const uint32_t a[] = {UINT32_MAX, 0, 7, 9, 1};
    const uint32_t b[] = {2, 0, 3, UINT32_MAX, 5};
    uint32_t out[5] = {0};
    const size_t width = 4;
    for (size_t n = 0; n <= 5; ++n) {
        add(a, b, out, n, width);
        printf("n=%zu full=%zu tail=%zu:", n, n / width, n % width);
        for (size_t i = 0; i < n; ++i) printf(" %" PRIu32, out[i]);
        puts("");
    }
    return 0;
}
```

**Predict before running:** For n=5 and width=4, predict the number of complete batches and leftover elements.

Output:

```text
n=0 full=0 tail=0:
n=1 full=0 tail=1: 1
n=2 full=0 tail=2: 1 0
n=3 full=0 tail=3: 1 0 10
n=4 full=1 tail=0: 1 0 10 8
n=5 full=1 tail=1: 1 0 10 8 6
```

The loop invariant is i <= n. The full-batch test uses n - i instead of i + width, avoiding overflow in the bound test. For n=0, neither loop reads input.

**Partitions of five positions for selected model widths; change width in the starter to test each row**

| Width | Complete batches | Tail |
| --- | --- | --- |
| 1 | 0; 1; 2; 3; 4 | none |
| 2 | 0,1; 2,3 | 4 |
| 3 | 0,1,2 | 3,4 |
| 4 | 0,1,2,3 | 4 |
| 8 | none | 0,1,2,3,4 |

### Follow the five-element call

- Line 9. A full batch fits. 5 - 0 >= 4. (i = 0, Remaining = 5, Written values = none)
- Line 11. Write positions 0 through 3. Each input pair is independent. (i = 0, Remaining = 5, Written values = 1,0,10,8)
- Line 12. Advance by four elements. Exactly one element remains. (i = 4, Remaining = 1, Written values = 1,0,10,8)
- Line 15. Write the scalar remainder. Index 4 is still within n. (i = 4, Remaining = 1, Written values = 1,0,10,8,6)
- Line 25. Print the five computed values. The bounds of this print loop are the same logical count. (i = 5, Remaining = 0, Written values = 1,0,10,8,6)

**Watch for:** Width zero is outside this example’s contract; it would prevent progress and make division invalid.

**Check:** For a novel seven-element input at width 3, which indexes are in the scalar tail?

1. 0,1,2
2. 6
3. 3,4,5

<details><summary>Answer</summary>

6. Two complete batches cover indices 0–5, leaving only index 6.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-lanes/2). Change width to 2. Predict n=5 full=2 tail=1 and verify that every value stays unchanged.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.
- Course notes: conversions (included in the explanation above) — Check integer promotions, usual arithmetic conversions, and narrowing.

**Optional further reading (internet required):**

- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)
- [C reference: conversions](https://en.cppreference.com/w/c/language/conversion.html)

Native source: `native/examples/simd-lanes-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-lanes-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Implement a portable lane-width experiment.

1. Run both readings unchanged.
2. Change the modeled width from 4 to 2, then try 1, 3 and 8. Keep the positive-width contract.
3. Compare the per-element results across widths; add an empty and a singleton input.

### Check your work

- No element is read or written past its count.
- The five-element sum remains 1,0,10,8,6 for every positive width.
- Explain why the model is not evidence of native SIMD instructions.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=simd-lanes-2
```

Chapter workspace command: `make chapter CHAPTER=simd-lanes`.

Generated from dist/part10.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/simd-lanes
