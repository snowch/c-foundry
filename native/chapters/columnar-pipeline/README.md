# Chapter 61: Composing columnar operators

Part 11: Advanced TinyDB. Teaching baseline: C17.

Compose the existing copied-column threshold operator into an inclusive score range. Work from actual TinyDB checkpoint 9, not a new database. These runnable bounded illustrations isolate individual operator stages; the checkpoint uses the real column.c and assembled application.

## Outcomes

- Compose two threshold masks without attempting a threshold outside the score domain.
- Gather stable row identities from live lanes in their original order.
- Use an independent row-first oracle to check the composed result.

## 61.1 Intersect inclusive range masks

An inclusive interval is an intersection of two predicates.

The nine actual checkpoint-9 scores in storage order are 90, 20, 90, 0, 100, 80, 79, 85, 80. In checkpoint 9 a mask marks score >= threshold, with bit 0 representing the first lane. For [lo,hi], intersect the lower mask with the complement of >=hi+1. When hi=100, no valid row is above it; set the excluded mask to zero. Both masks refer to the same copied snapshot. This small illustration computes those masks in portable C; your actual project calls the previously implemented guarded column filter for each bound. Implement this stage in the existing learner project at [checkpoint 10](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-ten). Revisit [the SIMD stable mask selection](https://snowch.github.io/c-foundry/#/chapter/simd-selection/1) and [guarded filter dispatch](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/1) before composing calls.

### main.c

```c
#include <stdio.h>
unsigned threshold(const int *scores, size_t lanes, int bound) {
    unsigned mask=0;
    for(size_t j=0;j<lanes;++j)
        if(scores[j]>=bound) mask|=1u<<j;
    return mask;
}
int main(void) {
    const int scores[]={90,20,90,0,100,80,79,85,80};
    const int lo=80, hi=90;
    for(size_t base=0;base<9;base+=4) {
        size_t lanes=9-base<4?9-base:4;
        unsigned lower=threshold(scores+base,lanes,lo);
        unsigned above=hi<100?threshold(scores+base,lanes,hi+1):0;
        printf("%u & ~%u = %u\n",lower,above,lower & ~above);
    }
}
```

**Predict before running:** Which batches have an upper-exclusion bit for [80,90]?

Output:

```text
5 & ~0 = 5
11 & ~1 = 10
1 & ~0 = 1
```

The second batch starts at index 4. Its score 100 (bit 0) satisfies the lower predicate but is excluded by the upper bound. The final batch has one live lane. The lower mask bounds the complement to valid lanes.

**Four logical lanes per batch; the final batch has one lane**

| Base | Scores | >=80 | >=91 | Range |
| --- | --- | --- | --- | --- |
| 0 | 90,20,90,0 | 5 | 0 | 5 |
| 4 | 100,80,79,85 | 11 | 1 | 10 |
| 8 | 80 | 1 | 0 | 1 |

**Watch for:** Using >=hi instead of >=hi+1 loses upper-bound equality. A complement alone has bits for nonexistent lanes.

**Check:** For inclusive [80,100], what supplies the upper-exclusion mask?

1. Call the threshold filter with 101, then complement its result.
2. Use zero; the accepted score domain has no above-100 row.
3. Use all one bits for above, so every valid lower bit survives.

<details><summary>Answer</summary>

Use zero; the accepted score domain has no above-100 row.. The existing filter accepts 0..100 only. No valid score exceeds 100, so the excluded mask is zero. All one bits would remove every lower bit.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/columnar-pipeline/1). Change hi from 90 to 100. Expect 5 & ~0 = 5, 11 & ~0 = 11, 1 & ~0 = 1. Explain why the 100 row returns.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

**Use the documentation (optional):** Why can the complement of the above-bound mask alone contain invalid tail bits?

<details><summary>Compare your answer</summary>

The bitwise complement flips every bit of the unsigned value, not only active lanes. Intersect with the lower mask, which already excludes missing lanes.

</details>

Native source: `native/examples/columnar-pipeline-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=columnar-pipeline-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 61.2 Gather stable row identities

A mask is not yet the selected records.

Each batch mask is relative to its own base. Visit live lanes in ascending order, reconstruct base+lane, and copy the ID from that position. Equal scores do not combine rows; each ID is distinct. The fixed mask fixture here is the preceding lesson’s [80,90] output. In the actual checkpoint compute masks rather than hardcoding them. Implement this stage in the existing learner project at [checkpoint 10](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-ten).

### main.c

```c
#include <stdio.h>
int main(void) {
    const int ids[]={30,10,50,20,40,60,70,80,90};
    const unsigned masks[]={5,10,1};
    size_t count=0;
    for(size_t base=0;base<9;base+=4) {
        size_t lanes=9-base<4?9-base:4;
        for(size_t lane=0;lane<lanes;++lane) {
            if(!(masks[base/4] & (1u<<lane))) continue;
            size_t index=base+lane;
            printf("%s%zu:%d",count?" ":"",index,ids[index]);
            ++count;
        }
    }
    printf("\ncount=%zu\n",count);
}
```

**Predict before running:** Predict each index and ID before running.

Output:

```text
0:30 2:50 5:60 7:80 8:90
count=5
```

Mask 10 is binary 1010, so lanes 1 and 3 in the second batch select global indices 5 and 7. The third mask selects index 8. These copied IDs retain storage order, not sorted ID order.

**Watch for:** Using lane instead of base+lane repeats the first four positions. Iterating all four lanes in a tail can read past the logical rows.

**Check:** Batch base 4 has mask 10, binary 1010. Which two index:ID pairs are selected?

1. 1:10 and 3:20 — use the lane number directly.
2. 4:40 and 6:70 — read bit positions from the opposite end.
3. 5:60 and 7:80 — add the batch base to lanes 1 and 3.

<details><summary>Answer</summary>

5:60 and 7:80 — add the batch base to lanes 1 and 3.. Bit 0 corresponds to the earliest row in the batch. Bits 1 and 3 select global indices 5 and 7, which contain IDs 60 and 80.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/columnar-pipeline/2). Change masks to {7,10,1}, simulating the fresh update of ID 10 to score 88. Expect 0:30 1:10 2:50 5:60 7:80 8:90 and count=6.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

Native source: `native/examples/columnar-pipeline-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=columnar-pipeline-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 61.3 Check with an independent row oracle

Test the result using a different algorithm, not a second run of the same operator.

The independent checkpoint caller walks the actual DbTable.rows directly. In this small excerpt the copied expected indices are the mask-gather result from the previous example. The row-first selection uses the direct inequalities >=lo and <=hi and compares order as well as count. A matching sum alone cannot establish correct membership or storage order. Implement this stage in the existing learner project at [checkpoint 10](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-ten).

### main.c

```c
#include <stdio.h>
int main(void) {
    const int scores[]={90,20,90,0,100,80,79,85,80};
    const size_t observed[]={0,2,5,7,8};
    size_t expected[9],count=0;
    for(size_t i=0;i<9;++i)
        if(scores[i]>=80 && scores[i]<=90) expected[count++]=i;
    int matches=count==sizeof observed/sizeof observed[0];
    for(size_t i=0;matches && i<count;++i)
        if(expected[i]!=observed[i]) matches=0;
    printf("row_count=%zu ordered_match=%d\n",count,matches);
}
```

**Predict before running:** Would swapping equal-score positions be detected?

Output:

```text
row_count=5 ordered_match=1
```

The loop does not rely on masks or the column filter. The hand-supplied result here is compared against independently determined global positions. The actual caller observes real collaborator calls and sweeps all 5151 valid range pairs in both modes.

**Watch for:** Comparing sets or total counts would miss reordered IDs. Reusing the mask builder to construct expected masks can reproduce the same bug.

**Check:** The observed indices are 2,0,5,7,8, not 0,2,5,7,8. Which independent check detects the error?

1. Count and sum; equal scores can never have distinct row identities.
2. Compare the complete ordered index sequence to the row-first oracle.
3. Sort both lists first, then compare only their membership.

<details><summary>Answer</summary>

Compare the complete ordered index sequence to the row-first oracle.. The observed list has the same membership and sum, but swaps equal-score rows. Only the ordered identity comparison detects that particular error.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/columnar-pipeline/3). Change observed to {2,0,5,7,8}; expect row_count=5 ordered_match=0. Membership and sum would still agree, but storage order does not.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

Native source: `native/examples/columnar-pipeline-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=columnar-pipeline-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Design and test ordered range selection before reducing scores.

1. Predict and run the [80,90] and [80,100] mask illustrations; derive the live indices and IDs without sorting.
2. Change the independent oracle observed list to reorder equal-score rows; compare count and ordered_match.
3. Read analytics.h and start the real analytics.c in your existing nine-module learner tree. Compose actual db_column_filter calls for the lower and upper conditions; skip the invalid 101 threshold.
4. Use the next chapter to add aggregates and fresh application action before expecting the full checkpoint command to pass.

### Check your work

- The range masks must preserve upper equality, exclude scores above hi and zero nonexistent tail bits.
- The row-first oracle must detect a reordered selection even when count and sum are unchanged.
- The full project is intentionally unfinished until the next practice; do not mark completion just for running a reference.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=columnar-pipeline-3
```

Chapter workspace command: `make chapter CHAPTER=columnar-pipeline`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/columnar-pipeline
