# Chapter 53: Selection, gather and reduction

Part 9: SIMD programming in C. Teaching baseline: C17.

Translate a predicate mask into stable row positions and independently check the resulting data.

## Outcomes

- Map bits relative to their own batch base.
- Gather only valid positions and preserve stable order.
- Accumulate selected scores with explicit bounds.
- Count only live mask bits.
- Distinguish shuffle and scatter maps; validate a complete permutation before publishing output.

## 53.1 Masks to stable row positions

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

## 53.2 Gather selected IDs and aggregate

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

## 53.3 Live-mask population count

Population count is the number of 1 bits, not the list of their positions. Exclude inactive tail lanes.

A mask of 0xa5 has bits at lanes 0, 2, 5 and 7. With five live lanes only bits 0 through 4 belong to the current array suffix; the live mask is 0x05. This portable count loop examines only those live bits. It needs no optional hardware POPCNT instruction. A compiler may choose a population-count instruction only under a suitable target contract.

### main.c

```c
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>

/* A mask represents at most eight lanes. Bits beyond live do not select rows. */
static bool count_live(uint32_t mask, unsigned live, unsigned *out) {
    if (live > 8) return false;
    unsigned count = 0;
    for (unsigned i = 0; i < live; ++i)
        count += (mask >> i) & 1u;
    *out = count;
    return true;
}
int main(void) {
    const uint32_t mask = 0xa5;
    unsigned count = 99;
    if (!count_live(mask,8,&count)) return 1;
    printf("8 live: %u\n",count);
    if (!count_live(mask,5,&count)) return 1;
    printf("5 live: %u\n",count);
    if (!count_live(mask,0,&count)) return 1;
    printf("0 live: %u\n",count);
    if (count_live(mask,9,&count)) return 1;
    printf("invalid width preserves count: %u\n",count);
    return 0;
}
```

**Predict before running:** For mask 0xff and five live lanes, predict the population count independently of eight-lane count.

Output:

```text
8 live: 4
5 live: 2
0 live: 0
invalid width preserves count: 0
```

For 8 live lanes all four set bits count. For 5 live lanes bits 5 and 7 cannot contribute. With no live lanes, there is nothing to examine. An invalid width is rejected before modifying the result. The count alone cannot recover the stable selection positions.

**Watch for:** Do not count all set bits of a tail mask or use a population count as a row identity. A machine POPCNT feature or compiler builtin does not imply AVX-512 vector population count support.

**Check:** Which lanes contribute for 0xa5 with five live lanes?

1. 0, 2
2. 0, 2, 5, 7
3. 5, 7

<details><summary>Answer</summary>

0, 2. Only bit positions 0 through 4 are live; bits 5 and 7 are outside the suffix.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-selection/3). Change 0xa5 to 0xff, predict 8, 5 and 0; then try 0x00. Explain why neither case gives a list of row positions.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

Native source: `native/examples/simd-selection-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-selection-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 53.4 Shuffle, scatter and collision policy

A shuffle selects input lanes in a new order; a scatter routes each input value to its named destination. Their index maps have opposite meanings.

Building on stable gather, the shuffle contract here is a permutation: out[i] = in[map[i]]. Scatter uses out[map[i]] = in[i]. Both maps in this exercise contain each index exactly once. n is the logical number of initialized input elements and writable output elements, never more than four; map length must equal n. The buffers are distinct. Zero needs no reads or writes. The staged array is private until every index and duplicate check succeeds; this is all-or-nothing for a single caller, not a concurrent atomic publication.

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>

enum { MAX_LANES = 4 };
/* Contract: n <= 4; map_n == n; arrays have n initialized inputs or
 * n writable outputs, in distinct non-overlapping buffers. Zero uses NULL.
 * Both maps must be permutations of 0..n-1. Failure writes no output. */
static bool permute(const int *in, size_t n, const size_t *map,
                    size_t map_n, int *out, bool scatter) {
    if (n > MAX_LANES || map_n != n) return false;
    bool seen[MAX_LANES] = {false};
    int staged[MAX_LANES];
    for (size_t i = 0; i < n; ++i) {
        size_t k = map[i];
        if (k >= n || seen[k]) return false;
        seen[k] = true;
        if (scatter) staged[k] = in[i];
        else staged[i] = in[k];
    }
    /* Every destination has exactly one value now. */
    for (size_t i = 0; i < n; ++i) out[i] = staged[i];
    return true;
}
static void print_values(const char *label, const int *p, size_t n) {
    printf("%s:",label);
    for (size_t i = 0; i < n; ++i) printf(" %d",p[i]);
    puts("");
}
int main(void) {
    const int values[] = {11,22,33,44};
    const size_t shuffle[] = {2,0,3,1};
    const size_t destinations[] = {3,1,0,2};
    const size_t duplicate[] = {3,1,1,2};
    const size_t outside[] = {3,1,4,2};
    int shuffled[4], out[4];
    if (!permute(values,4,shuffle,4,shuffled,false) ||
        !permute(shuffled,4,destinations,4,out,true)) return 1;
    print_values("shuffle",shuffled,4);
    print_values("scatter",out,4);
    if (permute(shuffled,4,duplicate,4,out,true) ||
        permute(shuffled,4,outside,4,out,true) ||
        permute(shuffled,4,destinations,3,out,true)) return 1;
    print_values("after rejected maps",out,4);
    if (!permute(NULL,0,NULL,0,NULL,true)) return 1;
    puts("empty succeeds");
    return 0;
}
```

**Predict before running:** On paper, trace both maps by writing the source and destination index for each of the four values. Predict after the invalid calls.

Output:

```text
shuffle: 33 11 44 22
scatter: 44 11 22 33
after rejected maps: 44 11 22 33
empty succeeds
```

Shuffle reads lanes 2,0,3,1 to produce 33,11,44,22. Scatter routes 33 to slot 3, 11 to slot 1, 44 to slot 0 and 22 to slot 2. A duplicate leaves one destination missing and might otherwise overwrite another. Rejecting an out-of-range index, duplicate or wrong length never publishes the private staged data. This is a bounded portable permutation, not a claim that the compiler emitted a shuffle/scatter instruction.

### Trace staging and collision rejection

- Line 18. Route source lane 0, value 33, to destination 3. The first destination is 3 and has not appeared before. (Operation = valid scatter, Staged slots 0,1,2,3 = —, —, —, 33, Visible output = not yet initialized)
- Line 18. Route source lanes 1, 2 and 3 to destinations 1, 0 and 2. Each is a distinct in-range destination; all four staged slots are initialized. (Operation = valid scatter, Staged slots 0,1,2,3 = 44, 11, 22, 33, Visible output = not yet initialized)
- Line 22. Copy every staged slot to the output array. All four map entries passed before publication. (Operation = valid scatter, Staged slots 0,1,2,3 = 44, 11, 22, 33, Visible output = 44, 11, 22, 33)
- Line 16. Reject the second occurrence of destination 1 in the next call. The private array is incomplete and is never copied to out. (Operation = duplicate scatter, Staged slots 0,1,2,3 = —, 11, —, 33, Visible output = 44, 11, 22, 33)

**Watch for:** Do not use map_n as an array capacity guarantee or skip collision validation. General gather may allow duplicates and a different scatter contract might define last-writer wins, but neither is this contract. Never load nonexistent lanes to fill a batch.

**Check:** Why does scatter postpone the copy into out?

1. To hide duplicate writes permanently
2. To preserve the old output if a later map entry is invalid
3. To fill inactive lanes from memory

<details><summary>Answer</summary>

To preserve the old output if a later map entry is invalid. Validation and staging must finish successfully before any destination becomes visible to the caller.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-selection/4). Change the shuffle map to {1,3,0,2}; predict shuffle 22 44 11 33 and scatter 11 44 33 22. Use the same invalid map calls; the output must remain unchanged.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

Native source: `native/examples/simd-selection-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-selection-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Build and check a stable selection over a column.

1. Predict the masks, original positions, IDs and sum.
2. Change the inclusive threshold from 80 to 81.
3. Check empty, exact-width, all-selected and none-selected inputs.
4. Predict the live-mask count for 0xA5 with five live lanes.
5. Trace the shuffle and scatter maps; try the edited permutation and verify that rejected maps preserve output.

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
