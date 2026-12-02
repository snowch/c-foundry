# Counting scan work before benchmarking

Complete Linux example, ready to edit and run in the browser terminal.

## 30.4 Counting scan work before benchmarking

Count actual search comparisons on growing datasets before measuring time. A benchmark needs a valid workload, correctness, a defined measured region and repeats. The capstone returns counted proxy work and copied rows from a fresh plan; it does not measure native execution speed.

Also editable and runnable inline in the browser course. Run this deterministic fixture here. Use Browser Linux for compiler comparisons; optional sanitizer and hardware-timing guidance is separate from the required browser lab.

The fixture initializes arrays of eight and 32 distinct positive IDs, then performs an actual absent-key scan. find increments comparisons immediately before each equality test and returns false only after all entries. The independent expectation is not found and comparisons==n. These are algorithm-level observed comparisons, not hardware instruction counts, cache reads or timings; compilers may optimize the implementation. The 128-row local dataset is separate from the eight-row teaching database.

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
enum { MAX_ROWS=128 };
bool find(const int *rows,size_t n,int key,size_t *comparisons) {
  *comparisons=0;
  for(size_t i=0;i<n;++i){
    ++*comparisons;
    if(rows[i]==key)return true;
  }
  return false;
}
int main(void) {
  size_t limit=32;
  int ids[MAX_ROWS];
  for(size_t n=8;n<=limit&&n<=MAX_ROWS;n*=4){
    for(size_t i=0;i<n;++i)ids[i]=(int)i+1;
    size_t comparisons;
    bool found=find(ids,n,-1,&comparisons);
    if(found||comparisons!=n)return 1;
    printf("rows=%zu absent_scan_comparisons=%zu found=%d\n",n,comparisons,found);
  }
  return 0;
}
```

**Predict before running:** How many comparisons does an absent search of 128 initialized IDs need?

Output:

```text
rows=8 absent_scan_comparisons=8 found=0
rows=32 absent_scan_comparisons=32 found=0
```

The absent key -1 requires eight and then 32 comparisons; the larger array has four times the elements and comparisons. Dataset construction and printing are outside the counted search. No wall-clock time is measured.

**Watch for:** Printing from the measured inner loop can dominate the operation you intended to measure.

**Check:** What should be excluded from a query-only timing region?

1. The actual query operation
2. Dataset construction and result formatting

<details><summary>Answer</summary>

Dataset construction and result formatting. Preparation and reporting answer different performance questions.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/ship/4). Change limit=32 to limit=128. Predict the additional rows=128 absent_scan_comparisons=128 found=0 line. Run and explain why the result remains absent.

**Extend the example:** For a separate native timing experiment, first validate results on an appropriately larger workload, use a monotonic timer around only the search operations, repeat and warm up, prevent elimination through consumed results, and report compiler flags, machine/environment and distribution. Do not present browser/guest timing as native cache performance.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: Big O (included in the explanation above) — Read an asymptotic bound as a growth claim, not an exact operation count.
- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.

**Optional further reading (internet required):**

- [NIST DADS: Big O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)
- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)

Native source: `native/examples/ship-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

