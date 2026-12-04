# Chapter 61: Typed joins and bounded work

Part 11: Advanced TinyDB. Teaching baseline: C17.

Join the full typed-selected rows from two independent actual TinyDB applications. Nested, sorted-run merge and bounded hash actions implement the same owned score equijoin. Preserve duplicate score runs, exact pair identities, bounded capacity and canonical order; count named work separately from timing.

## Outcomes

- Predict all matching score pairs across two bounded tables.
- Preserve repeated score runs and resolve hash collisions with actual equality.
- Measure controlled bounded actions after correctness and preserve the learner archive.

## 61.1 Enumerate repeated-score pairs

Join by equality of score, not by equality of unique IDs.

The left typed conjunction selected 30/90, 50/90, 60/80, 80/85. The independent right app has IDs/scores 7/90, 2/80, 9/90, 4/70, 6/85. Its unrestricted typed result is ordered by ID. This excerpt starts with those actual expected selected rows and enumerates the baseline nested pair order. In the real project both sides must call the typed selection, retain side-specific failure status and stage a complete join result. Implement this stage in your actual learner project at [checkpoint 11](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-eleven).

### main.c

```c
#include <stdio.h>
typedef struct { int id, score; } Key;
int main(void) {
    const Key left[]={{30,90},{50,90},{60,80},{80,85}};
    const Key right[]={{2,80},{4,70},{6,85},{7,90},{9,90}};
    size_t pairs=0,comparisons=0;
    for(size_t i=0;i<4;++i)
        for(size_t j=0;j<5;++j) {
            ++comparisons;
            if(left[i].score==right[j].score) {
                printf("%d,%d:%d\n",left[i].id,right[j].id,left[i].score);
                ++pairs;
            }
        }
    printf("pairs=%zu comparisons=%zu\n",pairs,comparisons);
}
```

**Predict before running:** List all six pairs before running.

Output:

```text
30,7:90
30,9:90
50,7:90
50,9:90
60,2:80
80,6:85
pairs=6 comparisons=20
```

Both left IDs 30 and 50 match both right IDs 7 and 9. There are four such pairs, plus one for score 80 and one for score 85. Four left rows times five right rows gives twenty pair comparisons.

**Watch for:** Grouping repeated scores into one row loses pair multiplicity. Compare exact left ID, right ID and score in canonical order, not just six matches.

**Check:** How many pairs arise from two matching rows on each side with the same score?

1. Four.
2. Two.

<details><summary>Answer</summary>

Four.. The equality join emits every matching combination, even when scores repeat.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/typed-joins/1). Change only {30,90} to {30,88}. Expect 50,7:90; 50,9:90; 60,2:80; 80,6:85, pairs=4 comparisons=20. In the actual app update ID 30 instead of editing output.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)

Native source: `native/examples/typed-joins-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=typed-joins-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 61.2 Merge complete equal-score runs

Sorted equal-score runs produce a Cartesian product within each matching run.

Sort owned selected row copies by (score, ID). Compare run heads, advance the entire lower run, or emit the cross-product of both equal runs before advancing both. This excerpt starts with the sorted copies and prints their merge emission order; the real action subsequently sorts pairs by (left ID,right ID), so its observable output matches nested order. Sort work, run-head comparisons, membership tests and pair emission are distinct. Implement this stage in your actual learner project at [checkpoint 11](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-eleven).

### main.c

```c
#include <stdio.h>
typedef struct { int id, score; } Key;
static size_t end(const Key *r,size_t n,size_t first) {
    size_t i=first+1;
    while(i<n&&r[i].score==r[first].score)++i;
    return i;
}
int main(void) {
    const Key left[]={{60,80},{80,85},{30,90},{50,90}};
    const Key right[]={{4,70},{2,80},{6,85},{7,90},{9,90}};
    size_t i=0,j=0,pairs=0,heads=0;
    while(i<4&&j<5) {
        ++heads;
        if(left[i].score<right[j].score)i=end(left,4,i);
        else if(left[i].score>right[j].score)j=end(right,5,j);
        else {
            size_t xend=end(left,4,i),yend=end(right,5,j);
            for(size_t x=i;x<xend;++x)
                for(size_t y=j;y<yend;++y) {
                    printf("%d,%d:%d\n",left[x].id,right[y].id,left[x].score);++pairs;
                }
            i=xend;j=yend;
        }
    }
    printf("pairs=%zu run heads=%zu\n",pairs,heads);
}
```

**Predict before running:** Which side advances first, and how many combinations does the final run emit?

Output:

```text
60,2:80
80,6:85
30,7:90
30,9:90
50,7:90
50,9:90
pairs=6 run heads=4
```

The initial right 70 run is skipped; 80 and 85 each produce one pair. The equal 90 runs each have two rows, giving four pairs. This emission order differs from ID order. The actual operator canonicalizes all emitted pairs before successful publication.

**Watch for:** Advancing only one row on equality may omit the other matches. Binary search or a merge on unique key alone does not solve repeated score runs.

**Check:** What should happen after emitting the equal-score run product?

1. Advance both complete runs and later canonicalize pair output.
2. Advance only the two head rows and treat the next equal scores as duplicates to discard.

<details><summary>Answer</summary>

Advance both complete runs and later canonicalize pair output.. Each equal-score run is consumed once after all its row combinations are emitted.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/typed-joins/2). Change right {7,90} to {7,88}; the score order remains sorted. Expect pairs 60,2:80; 80,6:85; 30,9:90; 50,9:90; pairs=4 run heads=5.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)

**Use the documentation (optional):** Why is the maximum pair capacity 16*16?

<details><summary>Compare your answer</summary>

Each selected row on one side can match each selected row on the other; neither input exceeds 16.

</details>

Native source: `native/examples/typed-joins-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=typed-joins-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 61.3 Resolve hash collisions and repeated matches

A hash bucket narrows candidates; only actual score equality establishes a match.

The actual right selection is owned, sorted by ID and has at most sixteen rows. Build four bucket heads and sixteen next-index slots; use a separate absent-index marker. Place each right row into score modulo four and retain each index even when scores repeat or collide. Probe matching buckets from the left selection and check actual scores before emitting each pair. Here the compact fixture uses the same design with five right rows and prints raw chain order; the actual checkpoint sorts pairs canonically. Scores 80,84,88 and100 collide in bucket zero, so a same-bucket candidate is not a successful join. Implement this stage in your actual learner project at [checkpoint 11](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-eleven).

### main.c

```c
#include <stdio.h>
typedef struct { int id, score; } Key;
enum { BUCKETS=4, CAPACITY=16 };
int main(void) {
    const Key left[]={{10,84},{20,100},{30,80},{40,80}};
    const Key right[]={{2,80},{4,81},{6,100},{7,84},{9,88}};
    size_t head[BUCKETS],next[CAPACITY];
    const size_t none=CAPACITY;
    size_t probes=0,pairs=0;
    for(size_t i=0;i<BUCKETS;++i)head[i]=none;
    for(size_t i=0;i<5;++i) {
        size_t b=(size_t)right[i].score%BUCKETS;
        next[i]=head[b];head[b]=i;
    }
    for(size_t i=0;i<4;++i) {
        size_t b=(size_t)left[i].score%BUCKETS;
        for(size_t k=head[b];k!=none;k=next[k]) {
            ++probes;
            if(left[i].score==right[k].score) {
                printf("%d,%d:%d\n",left[i].id,right[k].id,left[i].score);
                ++pairs;
            }
        }
    }
    printf("build=5 probes=%zu pairs=%zu index_slots=%d\n",probes,pairs,BUCKETS+CAPACITY);
}
```

**Predict before running:** Predict candidate probes and exact matching pairs, including collision-only score 88.

Output:

```text
10,7:84
20,6:100
30,2:80
40,2:80
build=5 probes=16 pairs=4 index_slots=20
```

All four left rows map to bucket zero. Four of five right rows are in that chain, so sixteen candidate score comparisons produce four matches. The right score 88 collides with 80 but does not match. A new 80 row can add a pair for each matching left row; the actual join retains every matching right row then sorts pairs by ID. Its hash workspace is twenty size_t slots, not total memory.

**Four-bucket hash illustration; bucket zero contains distinct scores**

| Right ID | Score | Bucket |
| --- | --- | --- |
| 2 | 80 | 0 |
| 4 | 81 | 1 |
| 6 | 100 | 0 |
| 7 | 84 | 0 |
| 9 | 88 | 0 |

**Watch for:** Overwriting one bucket head without linking its previous row loses duplicates and collisions. Accepting bucket equality alone emits false pairs; distinct scores share the bucket.

**Check:** When does a same-bucket candidate become a join result?

1. Only when the actual scores equal.
2. Immediately on hash bucket equality.

<details><summary>Answer</summary>

Only when the actual scores equal.. A bounded bucket partitions possible scores; equality must still be tested.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/typed-joins/3). Change {9,88} to {9,80}. Expect two additional pairs, 30,9:80 and 40,9:80, each before its ID-2 match in raw chain order. Build and probe counts stay 5 and 16; pairs=6. The actual join canonicalizes the pairs.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)

Native source: `native/examples/typed-joins-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=typed-joins-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 61.4 Compare controlled bounded operator work

Named work counters identify different stages, not a common unit of time.

For the actual six-pair fixture, the reference reports nested pair comparisons 20, merge run-head comparisons 4, row-sort comparisons 10 and pair-sort comparisons 12. Hash build rows, candidate equality probes, index-array bytes and canonical pair-sort comparisons describe additional distinct work. Neither comparison count includes full app preparation, validation, run membership tests, copying or hardware effects. The input limit is 16 rows per side and at most 256 output pairs; do not enlarge the actual DB_CAPACITY to create a benchmark. Use the optional native script only after exact row and pair identity checks, with 4,8,16 rows per side, fixed score bounds [25,75], balanced versus all-score-50 inputs, three rotating trials of 1000 actions. Separate fixture setup from whole actions; each actual selection rebuilds its own context. Do not subtract separate samples to invent join-only time. Implement this stage in your actual learner project at [checkpoint 11](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-eleven).

### main.c

```c
#include <stdio.h>
int main(void) {
    const size_t left=4,right=5,pairs=6;
    const size_t heads=4,row_sort=10,pair_sort=12;
    printf("selected=%zu,%zu pairs=%zu nested=%zu\n",
        left,right,pairs,left*right);
    printf("merge heads=%zu row sort=%zu pair sort=%zu\n",
        heads,row_sort,pair_sort);
    printf("maximum bounded pairs=%zu\n",(size_t)16*16);
}
```

**Predict before running:** What is the maximum number of pairs from two completely matching 16-row results?

Output:

```text
selected=4,5 pairs=6 nested=20
merge heads=4 row sort=10 pair sort=12
maximum bounded pairs=256
```

The values are named observed logical counts from the known project fixture. Even though merge heads is 4 rather than 20, additional sorting work and output costs remain. The optional native benchmark uses C process CPU time, prints flags/target and repeat variation, not emulator hardware speed.

**Watch for:** A low run-head count alone cannot establish a faster path. A 16-row result is too small to justify a cache or bandwidth claim; the all-matching output itself has 256 pairs.

**Check:** Before comparing actual native actions, what must agree?

1. All exact row and pair identities for the same input and bounds.
2. Only the advertised number of run-head comparisons.

<details><summary>Answer</summary>

All exact row and pair identities for the same input and bounds.. Correctness and workload equality precede timing. Distinct counters describe different work.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/typed-joins/4). Use the observed full-match native fixture: change left=4,right=5,pairs=6 to left=16,right=16,pairs=256; heads=1,row_sort=30,pair_sort=255. Predict nested=256. Explain why this still cannot prove a cache speedup.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)

Native source: `native/examples/typed-joins-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=typed-joins-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Complete actual TinyDB checkpoint 11 with both access orders and nested, sorted-run merge and hash joins.

1. Predict and run the nested, sorted-run and collision hash excerpts; apply each transfer and compare every pair identity.
2. Read operators.h and OPERATORS.md; implement all three joins using typed selection of each actual app, repeated runs, collision equality and canonical pairs.
3. In Browser Linux run make project PROJECT=tinydb-operators in the same ten-module learner tree. Read the failure, fix your source and rerun. The separate REFERENCE=1 command never modifies your code.
4. After success, optionally run python3 tools/bench_tinydb_operators.py --compiler gcc on a native host. Export operators.c and the full eleven-module archive; restore a separate fresh matching guest.

### Check your work

- Both actual access orders, named estimates/candidates and exact all row fields agree with the independent oracle.
- All three joins preserve exact ordered pairs, reject hash collision-only nonmatches, cover empty/full 256 pairs and preserve previous output on failed selection.
- Rerun all eleven learner project commands after restoring verified work; timing is supplementary and proves no hardware speedup.

Audit command (checks the documented portable target, not every extension):

```sh
make project PROJECT=tinydb-operators
```

Chapter workspace command: `make chapter CHAPTER=typed-joins`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/typed-joins
