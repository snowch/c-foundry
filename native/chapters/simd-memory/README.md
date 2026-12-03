# Chapter 47: Memory bounds, alignment and masks

Part 10: SIMD foundations in C. Teaching baseline: C17.

Learn how a contiguous batch relates to actual objects and how a predicate creates a mask. Bounds and alignment are distinct requirements.

## Outcomes

- Distinguish element indexes, byte strides and alignment.
- Partition full batches and scalar tails without overreading.
- Convert a modeled mask into stable selected indices.

## 47.1 Contiguous elements and safe bounds

Adjacent array elements have a known stride; the starting address and object bounds are separate questions.

`sizeof a[0]` gives the size in C bytes of one element. The difference of two pointers in the same array gives an element count. `_Alignof` reports a type requirement, not an assertion of 16-byte or 32-byte alignment. See [array bounds](https://snowch.github.io/c-foundry/#/chapter/arrays-strings/1) and [padding and alignment](https://snowch.github.io/c-foundry/#/chapter/structured-data/3).

### main.c

```c
#include <stdio.h>
#include <stddef.h>

int main(void) {
    unsigned char a[] = {2, 4, 6, 8, 10};
    const size_t n = sizeof a / sizeof a[0];
    const size_t width = 4;
    size_t i = 0;
    while (n - i >= width) {
        printf("batch at %zu:", i);
        for (size_t k = 0; k < width; ++k) printf(" %u", (unsigned)a[i+k]);
        puts("");
        i += width;
    }
    for (; i < n; ++i) printf("tail %zu: %u\n", i, (unsigned)a[i]);
    printf("stride=%zu distance=%td\n", sizeof a[0], &a[3] - &a[0]);
    return 0;
}
```

**Predict before running:** Predict whether index 4 is included in a full batch.

Output:

```text
batch at 0: 2 4 6 8
tail 4: 10
stride=1 distance=3
```

The stride for unsigned char is one C byte by definition. The pointer difference is three elements. Nothing here dereferences a vector pointer or asserts a larger alignment.

**Watch for:** An aligned address does not grant access to bytes outside the object. A logical array length is not rounded up simply because the modeled width is four.

**Check:** Can a 16-byte aligned address make a five-element object safely readable as 16 bytes?

1. Yes
2. No

<details><summary>Answer</summary>

No. Alignment says nothing about the object’s available extent.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-memory/1). Change width to 2. Predict two full batches and a tail at 4.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)

**Use the documentation (optional):** Can a full batch include an element past the array end?

<details><summary>Compare your answer</summary>

No. Array indexing must identify an element within the array; a pointer one past the last element may not be dereferenced.

</details>

Native source: `native/examples/simd-memory-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-memory-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 47.2 Predicate masks and stable selection

A lane comparison creates a yes/no result for each active element. Model those results as bits of an unsigned mask.

Bit k represents lane k in a complete four-element batch; index i+k is the original position. Use inclusive greater-than-or-equal selection. The scalar tail does not acquire fictitious lanes. Stable output order follows increasing indices.

### main.c

```c
#include <stdio.h>
#include <stddef.h>

static void select_scores(const unsigned *score, size_t n, unsigned limit) {
    size_t i = 0;
    printf("n=%zu:", n);
    for (; n - i >= 4; i += 4) {
        unsigned mask = 0;
        for (unsigned k = 0; k < 4; ++k)
            if (score[i+k] >= limit) mask |= 1u << k;
        printf(" mask=0x%x", mask);
        for (unsigned k = 0; k < 4; ++k)
            if (mask & (1u << k)) printf(" %zu", i+k);
    }
    for (; i < n; ++i)
        if (score[i] >= limit) printf(" %zu", i);
    puts("");
}
int main(void) {
    const unsigned score[] = {0, 80, 79, 100, 80};
    const unsigned limit = 80;
    for (size_t n = 0; n <= 5; ++n) select_scores(score, n, limit);
    return 0;
}
```

**Predict before running:** Predict the mask in the first complete batch and the selected original indices for n=5.

Output:

```text
n=0:
n=1:
n=2: 1
n=3: 1
n=4: mask=0xa 1 3
n=5: mask=0xa 1 3 4
```

The full batch selects lanes 1 and 3, so the mask is 2+8=10 (hex a). Index 4 is a scalar-tail match.

### Follow the inclusive mask in the five-element call

- Line 8. Start the first complete batch with a clear mask. Four positions fit inside the five-element input. (Batch base = 0, Mask = 0x0, Selected indices = none)
- Line 10. The comparisons select lanes 1 and 3. 80 and 100 meet the inclusive limit. (Batch base = 0, Mask = 0xa, Selected indices = none)
- Line 13. Print original positions using the base plus lane index. The set bits have offsets 1 and 3. (Batch base = 0, Mask = 0xa, Selected indices = 1,3)
- Line 16. The scalar tail qualifies. The fifth score is also equal to 80. (Batch base = 4, Mask = not applicable, Selected indices = 1,3,4)

**Watch for:** A mask bit is relative to its batch. Printing k instead of i+k fails for later batches. Using > instead of >= drops scores equal to the threshold.

**Check:** A second full batch at base 4 has mask 0x5. Which original indices does it select?

1. 0,2
2. 4,6
3. 5,7

<details><summary>Answer</summary>

4,6. Bits 0 and 2 are relative to the batch base; add 4 to each.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-memory/2). Change limit to 81. Predict n=5: mask=0x8 3. Then restore 80.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)

Native source: `native/examples/simd-memory-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-memory-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Implement a stable bounded selection oracle.

1. Run the starter for empty, short, full and odd sizes.
2. Change the threshold from 80 to 81, then compare inclusive and strict predicates.
3. Change only the final score to 79 and verify the full-batch mask stays the same while selection changes.

### Check your work

- At threshold 80, five elements yield indices 1,3,4.
- At threshold 81, only index 3 is selected.
- No batch reads beyond n; indices retain input order.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=simd-memory-2
```

Chapter workspace command: `make chapter CHAPTER=simd-memory`.

Generated from dist/part10.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/simd-memory
