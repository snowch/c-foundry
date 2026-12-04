# Split aligned column slices and reassemble

Complete Linux example, ready to edit and run in the browser terminal.

## 66.1 Split aligned column slices and reassemble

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

