# Chapter 58: Filtered column aggregates

Part 11: Advanced TinyDB. Teaching baseline: C17.

Reduce selected scores to count, sum, extrema and explicit empty state, then connect a fresh action to the same assembled app. Interpret the bounded work without inferring physical hardware speed.

## Outcomes

- Compute unsigned aggregates over selected scores and distinguish empty from zero.
- Compare old copied snapshot and fresh typed app action after a real table edit.
- Count logical workload separately from setup, validation and physical measurement.

## 58.1 Reduce selected scores

Only selected rows contribute to aggregates.

Use the mask-gather indices from the first chapter to reduce unsigned scores. The maximum valid sum is 16*100=1600, which fits unsigned int on every conforming C17 implementation. Track whether the first selected row has initialized min and max; an empty result has has_rows false and zero extrema by this API, not SQL NULL semantics. Implement this stage in the existing learner project at [checkpoint 10](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-ten).

### main.c

```c
#include <stdio.h>
#include <stdbool.h>
int main(void) {
    const unsigned scores[]={90,20,90,0,100,80,79,85,80};
    const size_t selected[]={0,2,5,7,8};
    size_t count=5;
    unsigned sum=0,min=0,max=0;
    bool has_rows=false;
    for(size_t j=0;j<count;++j) {
        unsigned x=scores[selected[j]];
        sum+=x;
        if(!has_rows || x<min) min=x;
        if(!has_rows || x>max) max=x;
        has_rows=true;
    }
    printf("count=%zu sum=%u min=%u max=%u has_rows=%d\n",
           count,sum,min,max,has_rows);
}
```

**Predict before running:** What are min and max before and after the first selected score?

Output:

```text
count=5 sum=425 min=80 max=90 has_rows=1
```

The first selected row initializes both extrema to 90. Later rows lower the minimum to 80. Repeated scores contribute once per selected row.

**Watch for:** Starting min at zero and never initializing it from a first selected row yields an incorrect minimum for positive scores. A nonempty zero-score result and an empty result have the same numeric extrema but different presence.

**Check:** What distinguishes a single selected score 0 from no selected scores?

1. Count and has_rows.
2. Sum and numeric extrema alone.

<details><summary>Answer</summary>

Count and has_rows.. The explicit presence flag distinguishes empty selection from a valid zero-valued row.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/columnar-aggregates/1). Change count=5 to count=0 and expect count=0 sum=0 min=0 max=0 has_rows=0. Then use selected[]={3} and count=1 to produce the zero-score row with has_rows=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

Native source: `native/examples/columnar-aggregates-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=columnar-aggregates-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 58.2 Retain a snapshot, refresh an app action

A new action must observe the actual current table, while an owned copy retains older values.

This value-copy illustration models just two fields of the actual snapshot ownership; the full project uses DbApp.table and copies all active IDs and scores with validation. In the real test the app inserts nine rows through its established SQL grammar, retains an owned snapshot, updates ID 10 via db_update, then compares old and fresh range results independently. This is not new SQL or a concurrent snapshot protocol. Implement this stage in the existing learner project at [checkpoint 10](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-ten).

### main.c

```c
#include <stdio.h>
typedef struct { int id; int score; } CopiedField;
int main(void) {
    CopiedField live={10,20};
    CopiedField retained=live;
    live.score=88;
    CopiedField fresh=live;
    printf("retained %d:%d selected=%d\n",retained.id,retained.score,
           retained.score>=80 && retained.score<=90);
    printf("fresh %d:%d selected=%d\n",fresh.id,fresh.score,
           fresh.score>=80 && fresh.score<=90);
}
```

**Predict before running:** Predict whether ID 10 joins [80,90] after its update.

Output:

```text
retained 10:20 selected=0
fresh 10:88 selected=1
```

The earlier copy still stores 20. The new copy stores 88 and adds this row to the accepted range, increasing count from five to six and sum from 425 to 513 in the full project.

**Watch for:** A borrowed row pointer is not an owned snapshot. A fresh app action must recopy the current table, rather than retain a static snapshot.

**Check:** After editing the table, what should happen to a previous owned snapshot?

1. It remains unchanged; a new app action takes a fresh copy.
2. It changes automatically to refer to the updated live table.

<details><summary>Answer</summary>

It remains unchanged; a new app action takes a fresh copy.. The snapshot owns copied values independent of the live table.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/columnar-aggregates/2). Change live.score=88 to live.score=100. Expect fresh 10:100 selected=0: it satisfies >=80 but is above 90. Complete the actual checkpoint and compare the retained and fresh action result.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

Native source: `native/examples/columnar-aggregates-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=columnar-aggregates-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 58.3 Count work without claiming hardware speed

Count bounded source-level work before interpreting performance.

The composed analytics scans the existing column twice when hi<100; each filter also validates and gathers, so the threshold count is not all work. The final gather visits live lanes and reduces selected scores. A row oracle walks rows directly, potentially short-circuiting comparisons. A logical payload estimate includes copied IDs and int32_t scores, not padding, names, validation, cache lines or actual memory traffic. With 16 rows at most, the project cannot establish physical cache or bandwidth improvement. Implement this stage in the existing learner project at [checkpoint 10](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-ten).

### main.c

```c
#include <stdio.h>
#include <stdint.h>
int main(void) {
    const size_t rows=9,selected=5;
    const int hi=90;
    const size_t calls=hi<100?2:1;
    printf("rows=%zu filter_calls=%zu logical_threshold_tests=%zu\n",
           rows,calls,rows*calls);
    printf("mask_intersections=%zu lane_checks=%zu reductions=%zu\n",
           (rows+3)/4,rows,selected);
    printf("payload_elements=%zu\n",2*rows);
}
```

**Predict before running:** How many source-level threshold comparisons disappear at hi=100?

Output:

```text
rows=9 filter_calls=2 logical_threshold_tests=18
mask_intersections=3 lane_checks=9 reductions=5
payload_elements=18
```

These are source-level counts for the known fixture, not measured instructions. A compiler with 4-byte int and int32_t copies 72 logical bytes for the 18 elements. The real pipeline also pays validation, copies and intermediate collection.

**Watch for:** A four-lane mask does not mean the operation runs four times faster. An emulator or tiny working set provides no physical bandwidth or cache conclusion.

**Check:** Can these counts tell you the physical speedup of the composed pipeline?

1. No; they omit real work and hardware effects.
2. Yes; the number of comparisons equals cycles.

<details><summary>Answer</summary>

No; they omit real work and hardware effects.. The prior performance chapters distinguish correctness, controlled measurement, setup, compiler and physical target. Counts only describe a defined workload.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/columnar-aggregates/3). Change hi=90 to hi=100 and selected=5 to selected=6. Expect filter_calls=1 logical_threshold_tests=9, mask_intersections=3 lane_checks=9 reductions=6, payload_elements=18. Explain why the mask intersection count does not change.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

**Use the documentation (optional):** Can an unsigned int represent the largest valid selected score sum?

<details><summary>Compare your answer</summary>

Yes. C requires UINT_MAX at least 65535; sixteen scores of at most 100 sum to at most 1600.

</details>

Native source: `native/examples/columnar-aggregates-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=columnar-aggregates-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Extend your actual learner-owned TinyDB with filtered aggregates and a fresh app action.

1. Run the aggregate example for empty and one selected zero score; distinguish has_rows.
2. Open native/projects/tinydb/ANALYTICS.md and implement analytics.c in your own tree, retaining all nine prior modules.
3. Use db_column_snapshot on the current app each invocation; compare the retained and fresh range with the independent caller.
4. Run make project PROJECT=tinydb-analytics in Browser Linux. Initial learner failure is expected. Read the caller, fix your source, rerun, and export analytics.c plus the full ten-module archive.

### Check your work

- Expect range [80,90] count 5 sum 425 min 80 max 90; after actual score 88 update the fresh count is 6 and sum is 513 while old snapshot is unchanged.
- All 5151 valid ranges in both modes and every capacity must agree with the row oracle. Invalid arguments and either failed collaborator call must preserve the prior result.
- Separate copied payload and work counts from physical timings, and restore all ten edited modules before deleting a backup.

Audit command (checks the documented portable target, not every extension):

```sh
make project PROJECT=tinydb-analytics
```

Chapter workspace command: `make chapter CHAPTER=columnar-aggregates`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/columnar-aggregates
