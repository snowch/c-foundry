# Discard the entire failed candidate

Complete Linux example, ready to edit and run in the browser terminal.

## 64.2 Discard the entire failed candidate

A failed later operation discards the complete staged candidate.

The first staged UPDATE30→91 is valid, but INSERT10 would duplicate the existing ID. Actual table operations return DbStatus; the transaction propagates the first failure and leaves live app, generation and separate success output unchanged. A nonterminated inline name rejects before passing it to table operations. Empty/oversize requests and saturated generation are rejected. DELETE ignores its unused name and score. Complete the actual learner module at [checkpoint 12](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-twelve). This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.

### main.c

```c
#include "../../projects/tinydb/transaction.h"
#include <stdio.h>
#include <inttypes.h>
static DbApp fixture(void) {
    DbApp a;db_app_init(&a);
    if(db_insert(&a.table,30,"Ada",90)!=DB_OK ||
       db_insert(&a.table,10,"Lin",80)!=DB_OK ||
       db_insert(&a.table,50,"Eve",70)!=DB_OK) { a.table.count=0; }
    return a;
}
int main(void) {
    DbApp a=fixture();DbVersionedApp live={0};
    if(db_versioned_init(&a,&live)!=DB_OK)return 1;
    DbTransaction request={.count=2,.ops={{DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_INSERT,10,"Bo",88}}};
    uintmax_t success=77;
    DbStatus status=db_txn_apply(&live,&request,&success);
    printf("duplicate=%d success=%d generation=%" PRIuMAX " score30=%d count=%zu output=%" PRIuMAX "\n",
           status==DB_DUPLICATE,status==DB_OK,live.generation,live.app.table.rows[0].score,live.app.table.count,success);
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

**Predict before running:** Predict all five fields before running.

Output:

```text
duplicate=1 success=0 generation=0 score30=90 count=3 output=77
```

The second operation rejects. The first update is still private, so score30 remains90 and output77 remains untouched. On the edited distinct ID the complete candidate succeeds.

**Complete publication or complete rejection**

| Batch | Live score30 | Generation | Success output |
| --- | --- | --- | --- |
| UPDATE then duplicate INSERT | 90 | 0 | 77 |
| UPDATE then distinct INSERT | 91 | 1 | 1 |

**Watch for:** Do not confuse a returned failure status with a partial successful update. The caller checks all pre-existing state bytes and success output on rejection.

**Check:** UPDATE30 is valid but INSERT10 is duplicate. Which live result is correct?

1. score30=91, generation=0, output=77: the first operation applies.
2. score30=90, generation=1, output=1: generation advances even on failure.
3. score30=90, generation=0, output=77: the candidate is discarded.

<details><summary>Answer</summary>

score30=90, generation=0, output=77: the candidate is discarded.. A failed batch publishes neither its candidate rows nor a success generation.

</details>

**Try:** Edit the example in Browser Linux.  Change INSERT10 to INSERT42. Expect duplicate=0 success=1 generation=1 score30=91 count=4 output=1. Explain why both staged operations now publish.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.

**Optional further reading (internet required):**

- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)
- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)
- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)

**Use the documentation (optional):** Why test generation saturation before adding one?

<details><summary>Compare your answer</summary>

The unsigned counter may wrap and repeat a logical generation. Check the maximum before addition; failure must preserve the prior complete state.

</details>

Native source: `native/examples/typed-transactions-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=typed-transactions-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

