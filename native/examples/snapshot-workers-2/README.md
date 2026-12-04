# Verify ordinary fallback and joined results

Complete Linux example, ready to edit and run in the browser terminal.

## 66.2 Verify ordinary fallback and joined results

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

