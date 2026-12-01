# Optional: nested-loop joins

Complete Linux example, ready to edit and run in the browser terminal.

## 28.6 Optional: nested-loop joins

An inner join emits every pair satisfying a relationship, excluding unmatched input rows. A nested loop tests all outer/inner combinations. Checkpoint 6 implements a key interval over one table only. This separate join example is not a new TinyDB SQL feature.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

For each person and order, nested tests equal person ID and records matching input pair indexes. Outer and inner describe loop roles, not outer-join semantics. The full nested loop compares N×M pairs plus output. indexed_join builds a stable one-to-many index of order row indexes sorted by person ID, then lower-bounds each outer ID and scans all equal inner keys. Ties preserve original input order for identical output ordering in this fixture. Build comparisons are separate from probe comparisons. Duplicate matching pairs are legitimate without DISTINCT; this model has no nullable keys, SQL parsing or page I/O. Bounds require at most eight people and sixteen orders with valid arrays.

### main.c

```c
#include "join.h"
#include <stdio.h>

int main(void) {
  Person people[]={{1,"Ada"},{2,"Grace"}};
  Order orders[]={{2,50},{1,20},{1,30}};
  size_t n=sizeof people/sizeof people[0],m=sizeof orders/sizeof orders[0];
  Join a,b;
  if(!nested(people,n,orders,m,&a)||!indexed_join(people,n,orders,m,&b))return 1;
  for(size_t i=0;i<a.count;++i){
    Match q=a.rows[i];
    printf("%s %d\n",people[q.person].name,orders[q.order].total);
  }
  printf("pairs=%zu matches=%zu index_probes=%zu build_comparisons=%zu equal=%d\n",
         a.probes,a.count,b.probes,b.build_comparisons,same_join(&a,&b));
  return !same_join(&a,&b);
}
```

### join.h

```c
#ifndef JOIN_H
#define JOIN_H
#include <stdbool.h>
#include <stddef.h>
enum { PEOPLE_MAX=8,ORDERS_MAX=16,JOIN_MAX=PEOPLE_MAX*ORDERS_MAX };
typedef struct { int id; const char *name; } Person;
typedef struct { int person,total; } Order;
typedef struct { size_t person,order; } Match;
typedef struct { Match rows[JOIN_MAX];size_t count,probes,build_comparisons; } Join;
bool nested(const Person *people,size_t n,const Order *orders,size_t m,Join *out);
bool indexed_join(const Person *people,size_t n,const Order *orders,size_t m,Join *out);
bool same_join(const Join *a,const Join *b);
#endif
```

### join.c

```c
#include "join.h"

bool nested(const Person *people,size_t n,const Order *orders,size_t m,Join *out){
  if(n>PEOPLE_MAX||m>ORDERS_MAX)return false;
  Join r={.count=0};
  for(size_t i=0;i<n;++i)for(size_t j=0;j<m;++j){
    ++r.probes;
    if(people[i].id==orders[j].person)r.rows[r.count++]=(Match){i,j};
  }
  *out=r;return true;
}
bool indexed_join(const Person *people,size_t n,const Order *orders,size_t m,Join *out){
  if(n>PEOPLE_MAX||m>ORDERS_MAX)return false;
  Join r={.count=0};
  size_t idx[ORDERS_MAX];
  // Stable insertion sort by inner key, preserving original row order for ties.
  for(size_t i=0;i<m;++i){
    size_t j=i;
    while(j){
      ++r.build_comparisons;
      if(orders[idx[j-1]].person<=orders[i].person)break;
      idx[j]=idx[j-1];--j;
    }
    idx[j]=i;
  }
  for(size_t i=0;i<n;++i){
    size_t lo=0,hi=m;
    while(lo<hi){
      size_t mid=lo+(hi-lo)/2;++r.probes;
      if(orders[idx[mid]].person<people[i].id)lo=mid+1;else hi=mid;
    }
    for(size_t j=lo;j<m;++j){
      ++r.probes;
      if(orders[idx[j]].person!=people[i].id)break;
      r.rows[r.count++]=(Match){i,idx[j]};
    }
  }
  *out=r;return true;
}
bool same_join(const Join *a,const Join *b){
  if(a->count!=b->count)return false;
  for(size_t i=0;i<a->count;++i)
    if(a->rows[i].person!=b->rows[i].person||a->rows[i].order!=b->rows[i].order)return false;
  return true;
}
```

**Predict before running:** How many of the six possible pairs qualify?

Output:

```text
Ada 20
Ada 30
Grace 50
pairs=6 matches=3 index_probes=8 build_comparisons=3 equal=1
```

Ada ID1 matches order totals 20 and 30; Grace ID2 matches 50. Six candidate pairs produce three matches. The tiny index model needs eight probe comparisons and three build comparisons, not automatically a benefit. Both ordered pair-index results are exactly equal.

**Original candidate-pair predicate matrix**

| Person | Order 2:50 | Order 1:20 | Order 1:30 |
| --- | --- | --- | --- |
| Ada (ID1) | false | true | true |
| Grace (ID2) | true | false | false |

**Watch for:** Returning only the first matching inner row changes a join into a lookup and loses duplicate matches.

**Check:** For N outer rows and M inner rows, how many candidate pairs does the plain nested-loop join examine?

1. Always N plus M
2. N times M

<details><summary>Answer</summary>

N times M. Every outer row scans all inner rows.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/planning/6). Change the last order from {1,30} to {2,30}. Predict Ada20, Grace50, Grace30 and six nested pairs. Run; compare both result sets, separate index probes and build comparisons.

**Extend the example:** Restore. Add {99,40} to orders and a person {3,"Ken"} to people in separate runs; lengths derive from arrays. Unmatched records do not emit pairs. Add a duplicate order {1,20} and observe both identical projected values remain because they have distinct pair indexes. Test complete pairs against the independent join oracle.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.
- Course notes: EXPLAIN QUERY PLAN (included in the explanation above) — Compare a plan explanation with measured execution work.

**Optional further reading (internet required):**

- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)
- [SQLite documentation: EXPLAIN QUERY PLAN](https://www.sqlite.org/eqp.html)

Native source: `native/examples/planning-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=planning-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

