# Chapter 70: Joined analytics on immutable snapshots

Part 11: Advanced TinyDB. Teaching baseline: C17.

Read an immutable owned snapshot with two joined POSIX jobs by reusing the actual accepted range analytics. Split on a logical four-row batch boundary, combine full ordered masks and identities, and retain an ordinary path for small inputs. The sixteen-row bound is not a hardware speed benchmark.

## Outcomes

- Compose complete ordered results from independent slices and aggregate presence.
- Check small-input ordinary fallback and exact equality before interpreting costs.

## 70.1 Split aligned column slices and reassemble

Split at a logical batch boundary before launching disjoint copied jobs.

Revisit [composed mask selection](https://snowch.github.io/c-foundry/#/chapter/columnar-pipeline). For nine rows, cut=floor((9/2)/4)*4=4. Left local mask5; right masks10,1. Offset the right local indices and masks by cut and cut/4 respectively. Add counts and sums; min/max only from present rows. Two actual jobs run the existing analytics on disjoint copied slices, and the caller joins before reading either result. Generation identifies the exact owned snapshot. Complete the actual learner module at [checkpoint 13](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-thirteen). This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.

### main.c

```c
#include "../../projects/tinydb/coordinator.h"
#include <stdio.h>
#include <inttypes.h>
static int copy_rows(DbOwnedSnapshot *snapshot,size_t count) {
    const int ids[]={30,10,50,20,40,60,70,80,90};
    const int scores[]={90,20,90,0,100,80,79,85,80};
    DbApp app;db_app_init(&app);DbVersionedApp live={0};
    for(size_t i=0;i<count;++i)
        if(db_insert(&app.table,ids[i],"row",scores[i])!=DB_OK)return 0;
    return db_versioned_init(&app,&live)==DB_OK && db_txn_snapshot(&live,snapshot)==DB_OK;
}
int main(void) {
    DbOwnedSnapshot snapshot={0};if(!copy_rows(&snapshot,9))return 1;
    DbParallelAnalytics p={0};const int hi=90;
    if(db_parallel_analytics(&snapshot,80,hi,DB_COLUMN_AUTO,&p).code!=COORD_OK)return 1;
    printf("generation=%" PRIuMAX " cut=%zu two_jobs=%d masks=",p.generation,p.cut,p.used_two_jobs);
    for(size_t i=0;i<p.analytics.batch_count;++i)printf("%s%u",i?",":"",p.analytics.masks[i]);
    printf(" ids=");
    for(size_t i=0;i<p.analytics.count;++i)printf("%s%d",i?",":"",p.analytics.ids[i]);
    printf(" count=%zu sum=%u min=%u max=%u\n",p.analytics.count,p.analytics.sum,p.analytics.min,p.analytics.max);
}
```

### reference_table.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/table.c"
```

### reference_query.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/query.c"
```

### reference_persistence.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/persistence.c"
```

### reference_pager.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/pager.c"
```

### reference_index.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/index.c"
```

### reference_planner.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/planner.c"
```

### reference_recovery.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/recovery.c"
```

### reference_app.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/app.c"
```

### reference_column.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/column.c"
```

### reference_analytics.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/analytics.c"
```

### reference_operators.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/operators.c"
```

### reference_transaction.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/transaction.c"
```

### reference_coordinator.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/coordinator.c"
```

**Predict before running:** Predict masks and full ordered IDs, not just aggregate sum.

Output:

```text
generation=0 cut=4 two_jobs=1 masks=5,10,1 ids=30,50,60,80,90 count=5 sum=425 min=80 max=90
```

Left slice sees scores90,20,90,0 and selects two. Right slice sees scores100,80,79,85,80 and selects three. Recombined masks preserve original batch positions; count5 and sum425.

**Independent slice results, [80,90]**

| Slice | Local masks | Count | Sum |
| --- | --- | --- | --- |
| 0..3 | 5 | 2 | 180 |
| 4..8 | 10,1 | 3 | 245 |

**Watch for:** Joining a failed create is invalid; join only successfully created threads. On a genuine failed join, do not free possible live job storage. Do not merge only sums or assume empty minima exist.

**Check:** Right local index1 is selected with cut4. What is its original index and ID?

1. 1/10, because output index is local to each job.
2. 4/40, because all right rows start at the cut.
3. 5/60, because original position is cut+local index.

<details><summary>Answer</summary>

5/60, because original position is cut+local index.. The right slice starts at original index4. Its local index1 corresponds to original index5 and ID60.

</details>

**Try:** Edit the example in Browser Linux.  Change hi=90 to hi=100. Expect masks=5,11,1 ids=30,50,40,60,80,90 count=6 sum=525 min=80 max=100.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/snapshot-workers-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=snapshot-workers-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 70.2 Verify ordinary fallback and joined results

A small-input ordinary path is a correct alternative, not a fake worker.

With fewer than eight rows no nonzero cut meets this split rule. Run ordinary existing analytics and report used_two_jobs=false. Compare every selected index and ID with an independent direct row predicate. At eight rows cut4 launches two jobs; correctness still requires exact identities. On non-POSIX run the portable app analytics on the owned snapshot directly. Revisit [equivalent work before timing](https://snowch.github.io/c-foundry/#/chapter/perf-method/1) and [scaling overhead](https://snowch.github.io/c-foundry/#/chapter/perf-scaling); this bounded fixture cannot establish physical speedup. Complete the actual learner module at [checkpoint 13](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-thirteen). This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.

### main.c

```c
#include "../../projects/tinydb/coordinator.h"
#include <stdio.h>
#include <inttypes.h>
static int copy_rows(DbOwnedSnapshot *snapshot,size_t count) {
    const int ids[]={30,10,50,20,40,60,70,80,90};
    const int scores[]={90,20,90,0,100,80,79,85,80};
    DbApp app;db_app_init(&app);DbVersionedApp live={0};
    for(size_t i=0;i<count;++i)
        if(db_insert(&app.table,ids[i],"row",scores[i])!=DB_OK)return 0;
    return db_versioned_init(&app,&live)==DB_OK && db_txn_snapshot(&live,snapshot)==DB_OK;
}
int main(void) {
    const size_t count=7;DbOwnedSnapshot snapshot={0};if(!copy_rows(&snapshot,count))return 1;
    DbParallelAnalytics p={0};
    if(db_parallel_analytics(&snapshot,80,90,DB_COLUMN_PORTABLE,&p).code!=COORD_OK)return 1;
    size_t selected=0;unsigned sum=0;int match=1;
    for(size_t i=0;i<count;++i){
        DbRow row=snapshot.app.table.rows[i];
        if(row.score<80||row.score>90)continue;
        sum+=(unsigned)row.score;
        if(selected>=p.analytics.count||p.analytics.indices[selected]!=i||p.analytics.ids[selected]!=row.id)match=0;
        ++selected;
    }
    match=match&&selected==p.analytics.count&&sum==p.analytics.sum;
    printf("rows=%zu cut=%zu two_jobs=%d selected=%zu sum=%u oracle=%d\n",
           count,p.cut,p.used_two_jobs,selected,sum,match);
    return !match;
}
```

### reference_table.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/table.c"
```

### reference_query.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/query.c"
```

### reference_persistence.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/persistence.c"
```

### reference_pager.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/pager.c"
```

### reference_index.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/index.c"
```

### reference_planner.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/planner.c"
```

### reference_recovery.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/recovery.c"
```

### reference_app.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/app.c"
```

### reference_column.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/column.c"
```

### reference_analytics.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/analytics.c"
```

### reference_operators.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/operators.c"
```

### reference_transaction.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/transaction.c"
```

### reference_coordinator.c

```c
/* Explicit comparison reference, not the learner project. */
#include "../../projects/tinydb/.reference/coordinator.c"
```

**Predict before running:** Predict cut, worker path and exact result before editing.

Output:

```text
rows=7 cut=0 two_jobs=0 selected=3 sum=260 oracle=1
```

Seven rows produce cut0; the selected scores90,90,80 total260. The direct row loop checks each position and ID. The eighth score85 joins the range and a four-row cut becomes possible.

**Watch for:** A two-job flag does not prove simultaneous physical execution, speed, or hardware locality. Include creation/join/copy/validation costs; distinguish logical worker count from measurement.

**Check:** What changes when count grows from seven to eight?

1. cut becomes4, two jobs are launched, and selected sum increases to345; no speed claim follows.
2. cut stays0 because the final row is a tail.
3. Physical throughput necessarily doubles because there are two jobs.

<details><summary>Answer</summary>

cut becomes4, two jobs are launched, and selected sum increases to345; no speed claim follows.. The split rule first permits a nonzero aligned cut at eight rows. The actual result remains checked independently.

</details>

**Try:** Edit the example in Browser Linux.  Change count=7 to count=8. Expect rows=8 cut=4 two_jobs=1 selected=4 sum=345 oracle=1. Explain why no physical timing follows.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

**Use the documentation (optional):** Does successful thread creation establish that the caller can read the worker's result?

<details><summary>Compare your answer</summary>

No. The caller needs a completion/synchronization contract such as successful join before reading worker-owned output; a failed join does not prove termination.

</details>

Native source: `native/examples/snapshot-workers-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=snapshot-workers-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Finish the actual POSIX owner and joined analytics checkpoint.

1. Predict [80,90] and [80,100] masks and full ordered identities from the real reference comparison.
2. Implement db_parallel_analytics in your actual coordinator.c; ensure a failed create joins acquired worker(s) before release.
3. Run the independent checkpoint 13 caller, export the module and full thirteen-module archive; restore into a fresh separate guest and rerun all prior contracts.

### Check your work

- Exact row oracle agrees on every count0..16 and both modes, tails and empty shards.
- No partial output on acquisition or collaborator failure. Distinguish ordinary POSIX small-input path from portable non-POSIX snapshot analytics and physical measurements.

Audit command (checks the documented portable target, not every extension):

```sh
make project PROJECT=tinydb-coordinator
```

Chapter workspace command: `make chapter CHAPTER=snapshot-workers`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/snapshot-workers
