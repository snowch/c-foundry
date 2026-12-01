# Measuring page reads and comparisons

Complete Linux example, ready to edit and run in the browser terminal.

## 28.5 Measuring page reads and comparisons

Count row visits, predicate tests, index navigation, emitted rows and cache-layer events separately. The project counts outer decoded rows scanned, index API calls and emitted rows. An index call may validate the entire pager and visit multiple leaves; these counters do not count that internal work, sorting, disk I/O or time.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

Both methods produce identical ordered keys from this sorted table, with at most eight rows. The scan touches all rows and tests each threshold. The index models sorted key metadata at the same positions as table rows, counts lower-bound comparisons separately, then fetches only matching data rows. Each row visit requests its logical page (four rows per page); a one-frame model counts a hit if that page is resident, else a modeled backing read. Index metadata access is not charged as data-page fetches. This is an executed deterministic C model, not actual file I/O or physical disk timing. The helpers require n<=MAX_ROWS, sorted keys for indexed access and valid input storage.

### main.c

```c
#include "access.h"
#include <stdio.h>

void report(const char *name,Access a) {
  printf("%s keys=",name);
  for(size_t i=0;i<a.count;++i)printf("%s%d",i?" ":"",a.keys[i]);
  printf("\nrows=%zu predicate_tests=%zu index_comparisons=%zu emitted=%zu requests=%zu hits=%zu modeled_reads=%zu\n",
         a.row_visits,a.predicate_tests,a.index_comparisons,a.count,
         a.pages.requests,a.pages.hits,a.pages.reads);
}
int main(void) {
  int ids[]={1,2,3,4,5,6,7,8},threshold=7;
  size_t n=sizeof ids/sizeof ids[0];
  if (n>MAX_ROWS) { puts("too many rows"); return 1; }
  Access a=scan(ids,n,threshold),b=indexed(ids,n,threshold);
  report("scan",a);report("index",b);
  printf("same=%d\n",same_access(&a,&b));
  return !same_access(&a,&b);
}
```

### access.h

```c
#ifndef ACCESS_H
#define ACCESS_H
#include <stdbool.h>
#include <stddef.h>
enum { MAX_ROWS=8, ROWS_PER_PAGE=4 };
typedef struct { size_t requests,hits,reads,last; bool valid; } PageModel;
typedef struct {
  int keys[MAX_ROWS];size_t count,row_visits,predicate_tests,index_comparisons;
  PageModel pages;
} Access;
Access scan(const int *rows,size_t n,int threshold);
Access indexed(const int *rows,size_t n,int threshold);
bool same_access(const Access *a,const Access *b);
#endif
```

### access.c

```c
#include "access.h"

static void touch(PageModel *p,size_t row) {
  size_t page=row/ROWS_PER_PAGE;
  ++p->requests;
  if (p->valid && p->last==page) ++p->hits;
  else {++p->reads;p->last=page;p->valid=true;}
}
Access scan(const int *rows,size_t n,int threshold) {
  Access a={.count=0};
  for(size_t i=0;i<n;++i){
    ++a.row_visits;touch(&a.pages,i);
    ++a.predicate_tests;
    if(rows[i]>=threshold)a.keys[a.count++]=rows[i];
  }
  return a;
}
Access indexed(const int *rows,size_t n,int threshold) {
  Access a={.count=0};
  // Sorted index metadata models keys with the same positions as sorted table rows.
  size_t lo=0,hi=n;
  while(lo<hi){
    size_t mid=lo+(hi-lo)/2;++a.index_comparisons;
    if(rows[mid]<threshold)lo=mid+1;else hi=mid;
  }
  for(size_t i=lo;i<n;++i){
    ++a.row_visits;touch(&a.pages,i);
    a.keys[a.count++]=rows[i];
  }
  return a;
}
bool same_access(const Access *a,const Access *b){
  if(a->count!=b->count)return false;
  for(size_t i=0;i<a->count;++i)if(a->keys[i]!=b->keys[i])return false;
  return true;
}
```

**Predict before running:** How many rows does each path visit, and do their actual returned keys agree?

Output:

```text
scan keys=7 8
rows=8 predicate_tests=8 index_comparisons=0 emitted=2 requests=8 hits=6 modeled_reads=2
index keys=7 8
rows=2 predicate_tests=0 index_comparisons=3 emitted=2 requests=2 hits=1 modeled_reads=1
same=1
```

The scan tests all eight IDs and emits 7,8; its row requests hit six times and read two modeled pages. The index performs three metadata comparisons and visits only rows 7,8 in the second logical page: two requests, one hit, one backing read. Both complete ordered result arrays match.

**Original compared logical work; reads are modeled**

| Path | Row visits | Metadata comparisons | Modeled reads |
| --- | --- | --- | --- |
| Scan | 8 | 0 | 2 |
| Index | 2 | 3 | 1 |

**Watch for:** Do not count every cache lookup as a backing read or every backing read as a physical disk operation. Name the layer and event being counted.

**Check:** Should emitted rows and inspected rows share one counter?

1. No
2. Yes

<details><summary>Answer</summary>

No. They measure different work and may differ greatly under selective filters.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/planning/5). Change threshold=7 to threshold=5. Predict both complete results and counters, then run. The scan still performs eight predicate tests; index accesses four rows in one page. Restore and try threshold 9 and 1 in separate runs, observing none and all matches.

**Extend the example:** Use the independent access fixture to compare every sorted row result and independently predicted scan/index counters for many thresholds and arrays. Real index navigation, page layout and cache behavior need explicit additional accounting.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.
- Course notes: EXPLAIN QUERY PLAN (included in the explanation above) — Compare a plan explanation with measured execution work.

**Optional further reading (internet required):**

- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)
- [SQLite documentation: EXPLAIN QUERY PLAN](https://www.sqlite.org/eqp.html)

Native source: `native/examples/planning-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=planning-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

