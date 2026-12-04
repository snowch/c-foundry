# Dispatch SQL through the same journal owner

Complete Linux example, ready to edit and run in the browser terminal.

## 74.1 Dispatch SQL through the same journal owner

Dispatch existing SQL without bypassing the owner.

From your F4 retained versions and journal checkpoint, create the actual same coordinator in journal mode. INSERT uses the parsed query to offer a typed transaction and collect the journal result; SELECT runs the real executor on one owned snapshot. Read [reserved queue slots](https://snowch.github.io/c-foundry/#/chapter/bounded-coordinator/2) first. No new grammar or live mutable pointer. Complete the learner module at [checkpoint 16](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-sixteen). This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include "../../projects/tinydb/service.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <sys/socket.h>
#include <sys/time.h>
static DbCoordinator *create(const char *path,size_t log_limit){
    DbOwnedSnapshot initial={0};db_app_init(&initial.app);DbCoordinator *owner=NULL;
    if(db_save(&initial.app.table,path)!=FILE_OK)return NULL;
    DbJournalOwnerStatus result=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);
    if(result.coordination.code!=COORD_OK||result.journal.code!=JOURNAL_OK||db_coordinator_start(owner).code!=COORD_OK)return NULL;
    return owner;
}
static int close_owner(DbCoordinator **owner){
    return db_coordinator_close(*owner).code==COORD_OK&&db_coordinator_join(*owner).code==COORD_OK&&db_coordinator_destroy(owner).code==COORD_OK;
}
int main(void){
    DbCoordinator *o=create("dispatch-base.tdb",4096);if(!o)return 1;
    const char *sql[]={"INSERT INTO people VALUES (8, 'Lin', 10);","SELECT * FROM people WHERE id = 8;"};
    DbServiceResponse r={0};
    for(size_t i=0;i<2;++i){DbServicePayload p={.length=strlen(sql[i])};memcpy(p.bytes,sql[i],p.length);
        if(!db_service_dispatch(o,&p,&r))return 1;
        printf("code=%d",(int)r.code);if(r.code==WIRE_SELECT_OK)printf(" row=%d,%s,%d",r.row.id,r.row.name,r.row.score);puts("");
    }
    DbOwnedSnapshot s={0};if(db_coordinator_snapshot(o,&s).code!=COORD_OK)return 1;
    printf("generation=%" PRIuMAX "\n",s.generation);return !close_owner(&o);
}
```

### reference_table.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/table.c"
```

### reference_query.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/query.c"
```

### reference_persistence.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/persistence.c"
```

### reference_pager.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/pager.c"
```

### reference_index.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/index.c"
```

### reference_planner.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/planner.c"
```

### reference_recovery.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/recovery.c"
```

### reference_app.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/app.c"
```

### reference_column.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/column.c"
```

### reference_analytics.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/analytics.c"
```

### reference_operators.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/operators.c"
```

### reference_transaction.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/transaction.c"
```

### reference_coordinator.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/coordinator.c"
```

### reference_versions.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/versions.c"
```

### reference_journal.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/journal.c"
```

### reference_service.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/service.c"
```

**Predict before running:** Explain why the row changes but the generation count does not.

Output:

```text
code=0
code=1 row=8,Lin,10
generation=1
```

The actual journal INSERT advances one generation. SELECT uses the copied snapshot and does not create another commit.

**Watch for:** Do not execute INSERT on a copied snapshot or an unlocked live table; both would violate the actual journal contract.

**Check:** Why is SELECT not a writer queue transaction here?

1. It bypasses synchronization using a live row pointer.
2. It executes against one complete snapshot copied under the owner lock.
3. The wire format guarantees isolation by itself.

<details><summary>Answer</summary>

It executes against one complete snapshot copied under the owner lock.. The copied app generation is coherent and read execution does not change the live table.

</details>

**Try:** Edit the example in Browser Linux.  Change the INSERT score10 to 11; expect code=1 row=8,Lin,11 and generation=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.
- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

Native source: `native/examples/local-db-service-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=local-db-service-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

