# Chapter 57: Locality and bounded traversals

Part 10: Performance engineering. Teaching baseline: C17.

Relate actual C access order to locality hypotheses, then check every coordinate and boundary before optional native measurement.

## Outcomes

- Trace row, column and tiled access order.
- Prove coverage for partial tiles and empty dimensions.
- Distinguish logical visits and native timings from modeled cache or hardware events.

## 57.1 Row, column and tiled order

Traverse identical initialized elements in row-major, column-major and tiled order. The output shows logical access order, not physical cache transactions.

The flat array stores consecutive columns in a row next to each other. A column-first traversal jumps by COLS elements between rows. A 2×3 tile traverses an actual bounded block then advances to the next block; a remaining edge can be smaller than the tile. For this finite fixture the bounds are fixed. Compare actual order, full coordinate coverage, and sum before timing. Cache-line size and bandwidth are separate target-dependent questions.

### main.c

```c
#include <stddef.h>
#include <stdio.h>
enum { ROWS = 3, COLS = 4 };
static void visit(const unsigned *a, size_t r, size_t c) {
    printf(" %u", a[r * COLS + c]);
}
int main(void) {
    const unsigned a[ROWS * COLS] = {1,2,3,4,5,6,7,8,9,10,11,12};
    printf("row:");
    for (size_t r = 0; r < ROWS; ++r)
        for (size_t c = 0; c < COLS; ++c) visit(a,r,c);
    printf("\ncolumn:");
    for (size_t c = 0; c < COLS; ++c)
        for (size_t r = 0; r < ROWS; ++r) visit(a,r,c);
    size_t tr = 2, tc = 3;
    printf("\ntile:");
    for (size_t rb = 0; rb < ROWS; rb += tr) {
        size_t re = rb + (ROWS-rb < tr ? ROWS-rb : tr);
        for (size_t cb = 0; cb < COLS; cb += tc) {
            size_t ce = cb + (COLS-cb < tc ? COLS-cb : tc);
            for (size_t r = rb; r < re; ++r)
                for (size_t c = cb; c < ce; ++c) visit(a,r,c);
        }
    }
    puts("");
    return 0;
}
```

**Predict before running:** Predict the first six tiled values and the four values in the right/bottom edges.

Output:

```text
row: 1 2 3 4 5 6 7 8 9 10 11 12
column: 1 5 9 2 6 10 3 7 11 4 8 12
tile: 1 2 3 5 6 7 4 8 9 10 11 12
```

The first tile visits 1,2,3 and 5,6,7. The right edge contains just column 3; the bottom row also has a smaller height. Each of the three traces visits every element exactly once.

**Logical tile positions and partial edges; values stand for coordinates**

| Row band | Column band | Visited values |
| --- | --- | --- |
| 0–1 | 0–2 | 1 2 3 5 6 7 |
| 0–1 | 3 only | 4 8 |
| 2 only | 0–2 | 9 10 11 |
| 2 only | 3 only | 12 |

### Follow the original tiled traversal

- Line 18. Set the first row band. Rows 0 and 1 fit; the remaining row is a later partial band. (Tile rows = 0–1, Tile columns = not yet selected, Tiled values printed = none)
- Line 22. Visit the first 2×3 tile. Both rows have three columns in this tile. (Tile rows = 0–1, Tile columns = 0–2, Tiled values printed = 1 2 3 5 6 7)
- Line 20. Bound the right edge to column 3. Only one column remains in this band. (Tile rows = 0–1, Tile columns = 3, Tiled values printed = 1 2 3 5 6 7)
- Line 22. Visit the two values of the right edge. The row band still has two rows. (Tile rows = 0–1, Tile columns = 3, Tiled values printed = 1 2 3 5 6 7 4 8)
- Line 18. Advance to the bottom row band. Only row 2 remains, not two rows. (Tile rows = 2, Tile columns = not yet selected, Tiled values printed = 1 2 3 5 6 7 4 8)
- Line 22. Visit columns 0–2 in row 2. This partial-height tile still has three columns. (Tile rows = 2, Tile columns = 0–2, Tiled values printed = 1 2 3 5 6 7 4 8 9 10 11)
- Line 22. Visit the final corner. Exactly one initialized coordinate remains. (Tile rows = 2, Tile columns = 3, Tiled values printed = 1 2 3 5 6 7 4 8 9 10 11 12)
- Line 25. Finish the tiled output line. All twelve coordinates have been visited. (Tile rows = done, Tile columns = done, Tiled values printed = 1 2 3 5 6 7 4 8 9 10 11 12)

**Watch for:** Keep tile dimensions positive and bounded; generalized loops should use the remaining span to advance rather than an overflowing index addition. Do not claim a physical cache hit/miss count from this order.

**Check:** Which value comes after 7 in the 2×3 tiled order?

1. 10
2. 4
3. 8

<details><summary>Answer</summary>

4. The next tile in the same band has only column 3; its first value is 4.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-locality/1). Change tc from 3 to 2. Predict tile order 1,2,5,6,3,4,7,8,9,10,11,12; compare actual output.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)

Native source: `native/examples/perf-locality-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-locality-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 57.2 Verify tiles and coverage: working sets and prefetch model

Check the full coordinate coverage of every tile size before interpreting performance. A sum alone can hide a missed or repeated position.

Use a fixed array of twelve flags for this finite 3×4 fixture. Accept only positive tile sizes and bound each step by the remaining span. Each in-bounds coordinate must be new: mark its flag and increment the visit count during traversal. Uniqueness and the correct cardinality establish coverage. Empty dimensions are valid and produce zero visits. A larger-than-matrix tile visits the whole input once. This checker reports logical invariants, not cache behavior.

### main.c

```c
#include <stddef.h>
#include <stdio.h>
#include <stdbool.h>
enum { ROWS = 3, COLS = 4 };
static bool check(size_t rows, size_t cols, size_t tr, size_t tc, size_t *visits) {
    if (rows > ROWS || cols > COLS || tr == 0 || tc == 0) return false;
    bool seen[ROWS * COLS] = {false};
    size_t count = 0;
    for (size_t rb = 0; rb < rows;) {
        size_t re = rb + (tr < rows-rb ? tr : rows-rb);
        for (size_t cb = 0; cb < cols;) {
            size_t ce = cb + (tc < cols-cb ? tc : cols-cb);
            for (size_t r = rb; r < re; ++r)
                for (size_t c = cb; c < ce; ++c) {
                    size_t k = r * COLS + c;
                    if (seen[k]) return false;
                    seen[k] = true;
                    ++count;
                }
            cb = ce;
        }
        rb = re;
    }
    if (count != rows * cols) return false;
    *visits = count;
    return true;
}
int main(void) {
    size_t n = 99;
    bool ok = check(3,4,2,3,&n);
    printf("odd edges=%d visits=%zu\n", ok,n);
    ok = check(3,4,1,1,&n);
    printf("one=%d visits=%zu\n", ok,n);
    ok = check(3,4,8,8,&n);
    printf("large=%d visits=%zu\n", ok,n);
    ok = check(0,4,2,3,&n);
    printf("empty=%d visits=%zu\n", ok,n);
    ok = check(3,4,0,3,&n);
    printf("invalid=%d retained=%zu\n", ok,n);
    return 0;
}
```

**Predict before running:** Predict visits for tile 1×1, tile 8×8, empty dimensions and zero-height tile.

Output:

```text
odd edges=1 visits=12
one=1 visits=12
large=1 visits=12
empty=1 visits=0
invalid=0 retained=0
```

Each nonempty valid traversal marks twelve distinct coordinates. The empty case marks none. Zero tile size rejects before starting; the caller's previous result stays zero.

**Watch for:** Checking only a final sum can miss a duplicate and an omission. Checking the coordinates is essential in a traversal experiment. Never deliberately access beyond the declared allocation to test an error.

**Check:** A 16-element uint32_t scan has 64 useful requested bytes. If elapsed is zero, what useful rate can you report?

1. 64 bytes per second
2. Unavailable: no positive denominator
3. Infinite physical memory bandwidth

<details><summary>Answer</summary>

Unavailable: no positive denominator. Only positive elapsed duration defines a rate; logical payload is not physical bandwidth.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-locality/2). Change only the first check(3,4,2,3,&n) to check(3,3,2,3,&n). Predict 9 distinct visits.

**Extend the example:** On a supported native POSIX host run the separate --measure harness with explicit dimensions and repetitions. Keep the input fixed, rotate traversal order, report median/range and exact checksums; interpret native timings only for that recorded configuration. The separate untimed trace observes the same kernel’s logical index order, not physical load order. Sweep the same existing scan kernel: python3 tools/check_performance_depth.py --sweep. On a native POSIX host add --measure --max-mib 64 to request up to 64 MiB (default 4 MiB). Each size has fixed initialized values across orders. Compare one repeated bank with two disjoint alternating banks where both fit the cap, at the same per-scan extent. Six rotations balance order and bank; bank-specific checksums identify a wrong bank. Useful requested bytes = count times four; divide only by positive elapsed seconds. This is not physical traffic or proved cache residency. In a 16-element example with modeled look-ahead distance four, only source indices 0–11 have a valid future element. Check the remaining extent before forming the pointer; a prefetch hint need not warm the cache. This model computes future indices only. Neither the inline example nor the sweep issues an explicit prefetch instruction. At checkpoint 11, the same learner-owned TinyDB operator benchmark in tools/bench_tinydb_operators.py compares fresh versus reused owned columns across a bounded corpus (see the typed joins project guide OPERATORS.md). It does not increase table capacity.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)

**Use the documentation (optional):** Can a tile include a coordinate past the original object boundary?

<details><summary>Compare your answer</summary>

No. Only elements within the actual initialized array may be accessed.

</details>

Native source: `native/examples/perf-locality-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-locality-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Build an independently checked traversal experiment.

1. Run the three literal access traces, predict the changed tile width and verify every coordinate.
2. Test 1×1, larger and partial tiles, empty dimensions and invalid zero width.
3. Compare repeated native measurements only for an actual supported host using the separate harness; document clock, compiler, target and samples.
4. For an illustrative 16-element scan in 8 time units, calculate 64 requested bytes / 8 = 8 bytes per unit. Zero time makes the rate unavailable. Run the bounded native sweep and distinguish actual clock readings from this model.

### Check your work

- Every valid coordinate appears once and no out-of-range coordinate is used.
- Invalid dimensions or zero tile sizes reject before work.
- Label modeled locality and actual measured elapsed separately.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=perf-locality-2
```

Chapter workspace command: `make chapter CHAPTER=perf-locality`.

Generated from dist/part11.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/perf-locality
