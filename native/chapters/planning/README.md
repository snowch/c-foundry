# Chapter 28: Choosing an execution plan

Part 6: Make the database faster and more reliable. Teaching baseline: C17.

Choose a valid access path using a simple stated cost estimate, then distinguish that estimate from actual logical execution counters. Compare equivalent ordered results and matching join pairs. This chapter contains toy models and standalone C operators, not a general SQL planner or measured physical disk I/O. Continue your learner-owned TinyDB at checkpoint 6: plan and execute an inclusive key interval using the previous modules.

## Outcomes

- Distinguish estimates from actual row and page counters.
- Use selectivity and ordering requirements in plan choice.
- Expose an understandable EXPLAIN result.

## 28.1 Table scans versus index lookups

A scan visits table pages. An index can narrow candidates, but matching rows may still require data-page fetches. In checkpoint 6 your planner chooses between scanning decoded rows and applying the checkpoint 5 index to the same packed snapshot.

The toy estimate counts one unit per page fetch: scan costs table_pages, index costs index_levels + data_pages. The original assumes a cold cache, one descent, a distinct data page per matched row, and no extra index-leaf traversal. The separate data_pages field allows a clustered alternative. Real caches, repeated access, random/sequential cost and CPU work are omitted. The code checks range and unsigned addition, chooses index only when strictly less than scan, and chooses scan on a tie. Both paths must produce the same query result; this example does not execute them. In this non-covering model, positive matches require at least one distinct data page; zero matches requires zero matched data pages.

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

typedef struct {
  size_t table_pages,index_levels,matches,data_pages;
} Estimate;
bool index_cost(Estimate e,size_t *out) {
  if ((e.matches>0 && e.data_pages==0) ||
      e.data_pages>e.table_pages || e.data_pages>e.matches ||
      e.data_pages>SIZE_MAX-e.index_levels) return false;
  *out=e.index_levels+e.data_pages;
  return true;
}
const char *choose(Estimate e,size_t cost) {
  return cost<e.table_pages?"index":"scan";
}

int main(void) {
  size_t wide_matches=98;
  Estimate narrow={.table_pages=100,.index_levels=3,.matches=1,.data_pages=1};
  Estimate wide={.table_pages=100,.index_levels=3,.matches=wide_matches,.data_pages=wide_matches};
  size_t a,b;
  if (!index_cost(narrow,&a)||!index_cost(wide,&b)) { puts("invalid estimate"); return 0; }
  printf("narrow=%s narrow_index_pages=%zu wide=%s wide_index_pages=%zu scan_pages=%zu\n",
         choose(narrow,a),a,choose(wide,b),b,wide.table_pages);
  return 0;
}
```

**Predict before running:** Which path wins at exactly 97 distinct matched data pages?

Output:

```text
narrow=index narrow_index_pages=4 wide=scan wide_index_pages=101 scan_pages=100
```

For 100 scan pages, three index levels and one distinct data page, the index estimate is 4. For 98 data pages it is 101, so the scan estimate 100 wins. These are estimated units, not observed reads or time.

**Crossover for 100 scan pages and three index levels**

| Distinct data pages | Index estimate | Choice |
| --- | --- | --- |
| 1 | 4 | index |
| 96 | 99 | index |
| 97 | 100 | scan (tie) |
| 98 | 101 | scan |

**Watch for:** Treating index lookup as free after O(log n) navigation ignores row fetches.

**Check:** Can an index be slower than a scan?

1. Yes, especially for many scattered matches
2. No, indexes always win

<details><summary>Answer</summary>

Yes, especially for many scattered matches. Lookup and row-fetch costs can exceed a sequential scan.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/planning/1). Change wide_matches from 98 to 20. Predict index cost 23 and wide=index. Repeat for 96, 97 and 98 to find the tie at 97 where cost 100 chooses scan.

**Extend the example:** Restore. Keep wide_matches=98 but replace .data_pages=wide_matches with .data_pages=10. Predict cost 13 and index. Clustering can change the page estimate without changing matching row count. In real indexes leaf traversal and repeated pages may also matter. In a separate restored run, setting .data_pages=0 with 98 matches reports invalid estimate; a covering-index path would need a different stated model.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.
- Course notes: EXPLAIN QUERY PLAN (included in the explanation above) — Compare a plan explanation with measured execution work.

**Optional further reading (internet required):**

- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)
- [SQLite documentation: EXPLAIN QUERY PLAN](https://www.sqlite.org/eqp.html)

Native source: `native/examples/planning-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=planning-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 28.2 Simple cost estimates and selectivity

Cardinality means a row count; selectivity is the fraction of input rows satisfying a predicate. A planner may estimate before running. The project uses a conservative possible-key count min(row count, inclusive interval width), not observed selectivity; compare its estimates for a point, a tie and a wider interval.

For 1,000 input rows and an estimated ten matches, the selectivity is 10/1000=0.01 (1%) and expected cardinality is ten. This count is supplied, not observed. The separate eight-score fixture has five distinct values and four occurrences of 90: a uniform estimate of 8/5 differs from the actual count. Uneven frequencies (skew) and dependent conditions (correlation) can make estimates wrong. The first calculation rejects matches greater than rows and chooses fraction zero for empty input with zero matches; that is a model convention, not a mathematical ratio 0/0.

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>

int main(void) {
  size_t rows=1000,matches=10;
  if (matches>rows) { puts("invalid estimate"); return 0; }
  double fraction=rows?(double)matches/(double)rows:0.0;
  printf("selectivity=%.2f percentage=%.2f expected_rows=%zu\n",fraction,100*fraction,matches);
  int scores[]={90,90,90,90,80,70,60,50};
  size_t n=sizeof scores/sizeof scores[0],observed=0,high=0,tagged=0,joint=0,distinct=0;
  for (size_t i=0;i<n;++i) {
    bool a=scores[i]>=80,b=i<4,new_value=true;
    for (size_t j=0;j<i;++j) if (scores[j]==scores[i]) new_value=false;
    if (new_value) ++distinct;
    if (scores[i]==90) ++observed;
    if (a) ++high;
    if (b) ++tagged;
    if (a&&b) ++joint;
  }
  printf("uniform_estimate=%.2f observed=%zu\n",(double)n/(double)distinct,observed);
  printf("joint_independent=%.4f joint_actual=%.4f\n",
         (double)high/n*((double)tagged/n),(double)joint/n);
  return 0;
}
```

**Predict before running:** What fraction and percentage correspond to the estimated ten of 1,000 rows?

Output:

```text
selectivity=0.01 percentage=1.00 expected_rows=10
uniform_estimate=1.60 observed=4
joint_independent=0.3125 joint_actual=0.5000
```

Casting before division keeps fractions. The estimated count ten was not measured. In the actual score fixture four of eight scores are 90, not 1.6. The conditions score>=80 (five rows) and tagged (first four rows) jointly match four rows: the independence product 5/8×4/8=0.3125 underestimates actual 4/8=0.5.

**Actual joint-condition counts in the eight-score fixture**

| Condition | Tagged | Not tagged |
| --- | --- | --- |
| Score ≥ 80 | 4 | 1 |
| Score < 80 | 0 | 3 |

**Watch for:** Do not multiply predicate selectivities without a justified independence assumption. Correlation can make the product too high or too low.

**Check:** What does selectivity describe?

1. Fraction of input rows matching a predicate
2. Absolute number of matching rows

<details><summary>Answer</summary>

Fraction of input rows matching a predicate. It is a fraction relative to input cardinality; a planner can estimate it before execution.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/planning/2). Change matches=10 to matches=100. Predict selectivity=0.10 percentage=10.00 expected_rows=100; the separate observed fixture remains unchanged. Explain why 0.10 is 10%.

**Extend the example:** Restore. Set rows=0 and matches=0 to test the explicit empty policy; then try matches greater than rows and observe invalid estimate. Inspect the eight-score fixture and the exact correlated-condition table.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.
- Course notes: EXPLAIN QUERY PLAN (included in the explanation above) — Compare a plan explanation with measured execution work.

**Optional further reading (internet required):**

- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)
- [SQLite documentation: EXPLAIN QUERY PLAN](https://www.sqlite.org/eqp.html)

Native source: `native/examples/planning-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=planning-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 28.3 Index-assisted filtering and ordering

An access order matching the requested order can return a range without sorting and stop after enough qualifying rows. The project returns copied rows in increasing key order with either path. The scan orders its candidates; the index reads its ordered leaves. Both include the upper endpoint.

The sorted array models index keys, not parsed SQL or a complete index. Lower-bound search counts key comparisons to find the first key >= lower. The output loop checks limit before reading a candidate key, counts inspected keys (including a boundary check when encountered), stops at upper, then applies a residual predicate reject_key. Increment emitted only for passing keys. Matching index direction, collation and all requested sort fields is necessary; a different order may require another path.

### main.c

```c
#include <stddef.h>
#include <stdio.h>

int main(void) {
  int keys[]={1,2,4,6,8,10};
  size_t n=sizeof keys/sizeof keys[0],limit=2,probes=0,inspected=0,emitted=0;
  int lower=4,upper=9,reject_key=-1;
  size_t lo=0,hi=n;
  while (lo<hi) {
    size_t mid=lo+(hi-lo)/2;
    ++probes;
    if (keys[mid]<lower) lo=mid+1; else hi=mid;
  }
  size_t start=lo;
  printf("keys=");
  for (size_t i=start;lower<upper&&emitted<limit&&i<n;++i) {
    ++inspected;
    int key=keys[i];
    if (key>=upper) break;
    if (key==reject_key) continue;
    printf("%s%d",emitted?" ":"",key);
    ++emitted;
  }
  printf("\nstart=%zu search_comparisons=%zu inspected=%zu emitted=%zu\n",
         start,probes,inspected,emitted);
  return 0;
}
```

**Predict before running:** Which two keys are emitted and which original candidate is not inspected?

Output:

```text
keys=4 6
start=2 search_comparisons=3 inspected=2 emitted=2
```

Lower bound for 4 is index 2. The loop reads 4 and 6, both pass, and stops once two results are emitted without inspecting 8. The three search comparisons belong to index navigation, separate from the two candidate inspections.

**Watch for:** An index ordered by ID cannot automatically satisfy ORDER BY name.

**Check:** When may an ordered scan stop for a limit?

1. After enough qualifying rows are emitted in the requested order
2. After merely examining that many candidates

<details><summary>Answer</summary>

After enough qualifying rows are emitted in the requested order. Residual predicates can reject candidates before they count toward the limit.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/planning/3). Change lower=4 to lower=5. Predict keys=6 8, start=3, and counts. Then set limit=1 and limit=0 in separate runs after restoring the original. No extra candidate is inspected after reaching the result limit.

**Extend the example:** Restore. Change reject_key=-1 to reject_key=4. The residual predicate rejects the first candidate; the two results become 6 and 8, inspected=3. Then set upper=lower in a separate restored run and observe no candidate inspections or emitted keys.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.
- Course notes: EXPLAIN QUERY PLAN (included in the explanation above) — Compare a plan explanation with measured execution work.

**Optional further reading (internet required):**

- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)
- [SQLite documentation: EXPLAIN QUERY PLAN](https://www.sqlite.org/eqp.html)

Native source: `native/examples/planning-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=planning-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 28.4 Implementing EXPLAIN

EXPLAIN describes an access path and the estimates behind it. Execution statistics are separate and may require actually running a query. The project plan records both estimates and the chosen path before execution; a changed packed snapshot requires a new plan.

The toy planner compares index_levels + data_pages with table_pages and prints the chosen plan, supplied matches, selected estimate and both alternatives. It assumes a cold cache and distinct data page per match in this fixture. It never accesses rows or measures time. Real EXPLAIN and EXPLAIN ANALYZE behavior depends on the product; an executing mode for mutating statements can change data unless an explicit policy prevents it. A plain plan inspection should not execute the change. This code implements no SQL EXPLAIN grammar. In this non-covering model, positive matches require at least one distinct data page; zero matches requires zero matched data pages.

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

typedef struct {
  size_t table_pages,index_levels,matches,data_pages;
} Estimate;
bool index_cost(Estimate e,size_t *out) {
  if ((e.matches>0 && e.data_pages==0) ||
      e.data_pages>e.table_pages || e.data_pages>e.matches ||
      e.data_pages>SIZE_MAX-e.index_levels) return false;
  *out=e.index_levels+e.data_pages;
  return true;
}
const char *choose(Estimate e,size_t cost) {
  return cost<e.table_pages?"index":"scan";
}

int main(void) {
  size_t matches=2;
  Estimate e={.table_pages=100,.index_levels=3,.matches=matches,.data_pages=matches};
  size_t cost;
  if (!index_cost(e,&cost)) { puts("invalid estimate"); return 0; }
  const char *plan=choose(e,cost);
  size_t selected=cost<e.table_pages?cost:e.table_pages;
  printf("PLAN %s estimated_matches=%zu estimated_pages=%zu scan_estimate=%zu index_estimate=%zu\n",
         plan,e.matches,selected,e.table_pages,cost);
  return 0;
}
```

**Predict before running:** Which of the two displayed estimates is selected for two distinct matches?

Output:

```text
PLAN index estimated_matches=2 estimated_pages=5 scan_estimate=100 index_estimate=5
```

Two distinct matched data pages and three levels estimate five units versus scan 100. The chosen index cost is five. The actual match count is unknown because no query has executed.

**Watch for:** A plan label without its important assumptions makes unexpected choices difficult to diagnose.

**Check:** Does this EXPLAIN fixture execute the query?

1. Yes
2. No

<details><summary>Answer</summary>

No. It reports the selected model; actual execution needs a separate explicit path.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/planning/4). Change matches=2 to matches=99. Predict PLAN scan estimated_matches=99 estimated_pages=100 scan_estimate=100 index_estimate=102. Explain why selected cost is 100, not 102.

**Extend the example:** Restore and try matches=97: both alternatives equal 100 and the strict comparison chooses scan. Use lesson 5 for a separate actual counter model; estimate values are not measured costs.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.
- Course notes: EXPLAIN QUERY PLAN (included in the explanation above) — Compare a plan explanation with measured execution work.

**Optional further reading (internet required):**

- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)
- [SQLite documentation: EXPLAIN QUERY PLAN](https://www.sqlite.org/eqp.html)

**Use the documentation (optional):** Does an EXPLAIN plan by itself establish how many pages the execution actually reads?

<details><summary>Compare your answer</summary>

No. It describes a chosen plan. Actual reads depend on execution, input, and caching; instrument and measure the operation counts separately.

</details>

Native source: `native/examples/planning-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=planning-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## Build it yourself

Compare equivalent access results and complete join pairs, separating estimated and observed logical work.

1. Choose Open Browser Linux below and run make check-examples PART=6. Read native/chapters/planning/access-contract.c and native/chapters/planning/join-contract.c in the source editor. The first compares scan/index result keys and modeled page events, the second independently enumerates all matching input pairs including duplicates. Expect PASS access contract; cases=21504 and PASS join contract; cases=4096.
2. To run the join fixture inline, replace only main.c on this workshop with native/chapters/planning/join-contract.c contents, leave join helpers unchanged, Run code and expect join contract passed; cases=4096, then Reset. From the restored original main, add {1,20} as a fourth Order (expect four matches, including two Ada 20 lines). Reset; add {99,40} as a fourth Order instead (expect three matches and no emitted 99 row). Reset; keep both valid array declarations but replace only size_t n=sizeof people/sizeof people[0] with size_t n=0 (pairs=0 matches=0 equal=1, although the index still builds). Reset; set m=0 in the same declaration (pairs=0 matches=0 equal=1, no index build). Restore after each independent scenario.
3. Return to lesson 5, Measuring page reads and comparisons. Reset its starter, change threshold=7 to threshold=5 and run. Both complete ordered key lists must be 5 6 7 8 with same=1. Compare scan predicate_tests=8, index rows=4, modeled_reads=2 versus 1, and their separate metadata comparisons. Explain why these actual logical counters differ from the cold-page estimates in lesson 1. Reset before trying another threshold.

### Check your work

- Compare ordered key arrays and all pair identities, not just counts. Separate actual logical comparisons, modeled backing reads and toy estimates.
- An indexed one-to-many lookup must return every matching inner row, not just the first.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=6
```

Chapter workspace command: `make chapter CHAPTER=planning`.

Generated from dist/part6.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/planning
