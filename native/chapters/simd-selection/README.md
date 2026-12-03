# Chapter 50: Selection, gather and reduction

Part 10: SIMD foundations in C. Teaching baseline: C17.

Translate a predicate mask into stable row positions and independently check the resulting data.

## Outcomes

- Map bits relative to their own batch base.
- Gather only valid positions and preserve stable order.
- Accumulate selected scores with explicit bounds.

## 50.1 Masks to stable row positions

For each full group, form a mask; translate each set bit to a position in the original column.

This portable model uses four-bit masks. Iterate the lanes in increasing order so selected rows remain stable. The final partial group uses scalar comparisons. The logical predicate is inclusive, as in [WHERE](https://snowch.github.io/c-foundry/#/chapter/execution/2).

### main.c

```c
#include <stdio.h>
#include <stddef.h>
static void select_rows(const int *scores, size_t n, int limit) {
    size_t i = 0;
    for (; n-i >= 4; i += 4) {
        unsigned mask = 0;
        for (size_t k = 0; k < 4; ++k)
            if (scores[i+k] >= limit) mask |= 1u << k;
        printf("mask %zu=0x%x:", i, mask);
        for (size_t k = 0; k < 4; ++k)
            if (mask & (1u << k)) printf(" %zu", i+k);
        puts("");
    }
    printf("tail:");
    for (; i < n; ++i) if (scores[i] >= limit) printf(" %zu", i);
    puts("");
}
int main(void) {
    const int scores[] = {90,20,90,0,100,80,79,85,80};
    const int limit = 80;
    select_rows(scores, 9, limit);
    select_rows(scores, 0, limit);
    return 0;
}
```

**Predict before running:** Predict both masks and all selected indices.

Output:

```text
mask 0=0x5: 0 2
mask 4=0xb: 4 5 7
tail: 8
tail:
```

The first mask is 1+4, the second is 1+2+8; their bases differ. Score 80 in the tail must still be selected.

### Trace two complete masks and the selected tail

- Line 6. Start with a clear first mask. Four initialized scores fit. (Batch base = 0, Mask = 0x0, Selected indices = none)
- Line 8. Select relative lanes 0 and 2. Both scores are 90. (Batch base = 0, Mask = 0x5, Selected indices = none)
- Line 11. Translate both lanes to original indices. The original batch base is zero. (Batch base = 0, Mask = 0x5, Selected indices = 0,2)
- Line 8. Form a separate mask for the second complete batch. Scores 100, 80 and 85 meet the inclusive limit. (Batch base = 4, Mask = 0xb, Selected indices = 0,2)
- Line 11. Translate relative lanes 0, 1 and 3 using base four. The original row positions are 4, 5 and 7. (Batch base = 4, Mask = 0xb, Selected indices = 0,2,4,5,7)
- Line 15. Check the scalar tail at index eight. Its score equals 80, so it is selected. (Batch base = 8, Mask = not applicable, Selected indices = 0,2,4,5,7,8)

**Watch for:** Do not confuse a lane index with the row index. Do not interpret a mask as the number of matching rows.

**Check:** Which original row does bit zero of the second mask identify?

1. 0
2. 4
3. 8

<details><summary>Answer</summary>

4. Its batch starts at original index four.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-selection/1). Change limit to 81; predict masks 0x5 and 0x9 and no tail match.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

Native source: `native/examples/simd-selection-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-selection-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 50.2 Gather selected IDs and aggregate

Gather reads fields from selected original positions; selection and reduction answer different questions.

Use an initialized position list in increasing order. Validate every position before gathering; then read exactly those scores and IDs. A bounded nine-element fixture uses scores from 0 to 100, so the sum fits in int. A shuffle rearranges elements already in a group, while a gather reads by index; a scatter writes by index and would need a separate duplicate-index policy.

### main.c

```c
#include <stdio.h>
#include <stddef.h>
static size_t select_rows(const int *scores, size_t n, int limit, size_t *pos) {
    size_t count = 0;
    for (size_t i = 0; i < n; ++i)
        if (scores[i] >= limit) pos[count++] = i;
    return count;
}
static int gather(const int *ids, const int *scores,
                  size_t n, const size_t *pos, size_t count) {
    for (size_t j = 0; j < count; ++j)
        if (pos[j] >= n) return 0;
    int sum = 0;
    printf("ids:");
    for (size_t j = 0; j < count; ++j) {
        printf(" %d", ids[pos[j]]);
        sum += scores[pos[j]];
    }
    printf(" count=%zu sum=%d\n", count, sum);
    return 1;
}
int main(void) {
    const int ids[] = {30,10,50,20,40,60,70,80,90};
    const int scores[] = {90,20,90,0,100,80,79,85,80};
    size_t pos[9];
    const int limit = 80;
    size_t count = select_rows(scores, 9, limit, pos);
    if (!gather(ids,scores,9,pos,count)) return 1;
    if (!gather(ids,scores,0,pos,0)) return 1;
    const size_t invalid[] = {9};
    printf("invalid rejected=%d\n", !gather(ids,scores,9,invalid,1));
    return 0;
}
```

**Predict before running:** Predict selected IDs, count and sum independently.

Output:

```text
ids: 30 50 40 60 80 90 count=6 sum=525
ids: count=0 sum=0
invalid rejected=1
```

The IDs are data, not positions. The selected scores are 90,90,100,80,85,80 and their sum is 525. Empty selection has no reads. Validation rejects position 9 before displaying any gathered row.

**Watch for:** The caller must allocate position capacity for n elements. Never gather using unvalidated arbitrary positions or treat a duplicate as a unique row unless that is the contract.

**Check:** If position 5 is selected, which ID is gathered?

1. 5
2. 60
3. 80

<details><summary>Answer</summary>

60. The ID array at index 5 contains 60.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-selection/2). Change limit to 81. Predict IDs 30 50 40 80, count 4, sum 365.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

**Use the documentation (optional):** Which positions may a gather read?

<details><summary>Compare your answer</summary>

Only valid positions of initialized elements within the specified array bounds.

</details>

Native source: `native/examples/simd-selection-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-selection-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Build and check a stable selection over a column.

1. Predict the masks, original positions, IDs and sum.
2. Change the inclusive threshold from 80 to 81.
3. Check empty, exact-width, all-selected and none-selected inputs.

### Check your work

- The original selected positions are 0,2,4,5,7,8.
- The original IDs and sum match the independent expected result.
- A missing tail or wrong batch base changes the independent outcome.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=simd-selection-2
```

Chapter workspace command: `make chapter CHAPTER=simd-selection`.

Generated from dist/part10.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/simd-selection
