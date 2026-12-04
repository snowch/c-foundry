# Commit versus reply delivery

Complete Linux example, ready to edit and run in the browser terminal.

## 74.4 Commit versus reply delivery

A missing acknowledgement is not a rollback.

Before the local service starts, a client writes a complete INSERT and closes its descriptor. The service reads the complete request, offers the actual journal writer and may commit despite an output error. Its own worker blocks SIGPIPE and the caller later observes the generation and row. The independent caller also injects a bounded zero/partial write failure, verifies actual replay and restarts from a verified F4 checkpoint. Do not automatically retry an unknown outcome. Complete the learner module at [checkpoint 16](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-sixteen). This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.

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
static int send_all(int fd,const unsigned char *data,size_t length){
    while(length){ssize_t n=send(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;
}
static int socket_timeouts(int fd){
    struct timeval timeout={.tv_sec=4};return setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof timeout)==0&&setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof timeout)==0;
}
int main(void){
    DbCoordinator *o=create("uncertain-base.tdb",4096);if(!o)return 1;
    int fd[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,fd)||!socket_timeouts(fd[0]))return 1;
    const unsigned char wire[]="\0\x29""INSERT INTO people VALUES (8, 'Lin', 10);";
    if(!send_all(fd[0],wire,sizeof wire-1)||close(fd[0]))return 1;
    DbServiceReport report={0};if(!db_service_serve_clients(o,&fd[1],1,3000,&report))return 1;
    DbOwnedSnapshot snapshot={0};if(db_coordinator_snapshot(o,&snapshot).code!=COORD_OK)return 1;
    DbRow row={0};if(db_app_sql(&snapshot.app,"SELECT * FROM people WHERE id = 8;",&row)!=DB_OK)return 1;
    printf("requests=%zu complete_replies=%zu generation=%" PRIuMAX " row=%d,%s,%d\n",report.requests,report.responses,snapshot.generation,row.id,row.name,row.score);
    return !close_owner(&o);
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

**Predict before running:** Explain commit and transfer as separate boundaries.

Output:

```text
requests=1 complete_replies=0 generation=1 row=8,Lin,10
```

The request was complete before peer close. Actual writer commits one generation, but no complete reply reaches the peer. A separately copied SELECT sees the row.

**Watch for:** A failed response is not a new DB failure status and cannot undo already published journal state. An unexpected owner failure after admission may leave a ticket or outcome unresolved; WIRE_ERROR is not rollback proof. Exactly-once delivery is not established.

**Check:** After response transfer fails, what does the client know?

1. The INSERT necessarily rolled back.
2. The outcome is unknown; observe committed state separately instead of automatic retry.
3. It necessarily received the success acknowledgement.

<details><summary>Answer</summary>

The outcome is unknown; observe committed state separately instead of automatic retry.. Only a complete acknowledgement establishes the response; commit may have already happened.

</details>

**Try:** Edit the example in Browser Linux.  Change INSERT score10 to 11 and expect row=8,Lin,11, same generation=1 and complete_replies=0.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.
- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.
- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

**Use the documentation (optional):** Why cannot an I/O failure undo a published transaction?

<details><summary>Compare your answer</summary>

Logical commit precedes response transport; a missing acknowledgement does not establish that live state rolled back. Observe committed state separately.

</details>

Native source: `native/examples/local-db-service-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=local-db-service-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

