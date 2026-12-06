# Serve one real local stream

Complete Linux example, ready to edit and run in the browser terminal.

## 78.2 Serve one real local stream

A real socketpair carries the exact framed request and response.

Revisit [local socketpair and directional shutdown](https://snowch.github.io/c-foundry/#/chapter/os-ipc/2) and [nonblocking flags and bounded retries](https://snowch.github.io/c-foundry/#/chapter/os-readiness/2): stream boundaries are not message boundaries. The caller sends a complete SQL INSERT in two writes, half-closes its write direction, then hands the peer to the actual bounded service. The response is small, copied and read after joined service cleanup. No remote destination. Complete the learner module at [checkpoint 16](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-sixteen). This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.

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
static int read_all(int fd,unsigned char *data,size_t length){
    while(length){ssize_t n=recv(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;
}
static int socket_timeouts(int fd){
    struct timeval timeout={.tv_sec=4};return setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof timeout)==0&&setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof timeout)==0;
}
int main(void){
    DbCoordinator *o=create("pair-base.tdb",4096);if(!o)return 1;
    int fd[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,fd)||!socket_timeouts(fd[0]))return 1;
    const unsigned char wire[]="\0\x29""INSERT INTO people VALUES (8, 'Lin', 10);";
    const size_t cut=1;unsigned char reply[3];DbServiceReport report={0};
    if(!send_all(fd[0],wire,cut)||!send_all(fd[0],wire+cut,sizeof wire-1-cut)||shutdown(fd[0],SHUT_WR))return 1;
    if(!db_service_serve_clients(o,&fd[1],1,3000,&report)||!read_all(fd[0],reply,sizeof reply)||close(fd[0]))return 1;
    printf("sent_parts=%zu,%zu reply=%02x %02x %02x frames=%zu eof=%d\n",cut,sizeof wire-1-cut,(unsigned)reply[0],(unsigned)reply[1],(unsigned)reply[2],report.requests,report.end==SERVICE_EOF);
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

**Predict before running:** The request is identical, independent of send chunking.

Output:

```text
sent_parts=1,42 reply=00 01 00 frames=1 eof=1
```

First write contains one header byte, second carries the rest. Neither write is guaranteed to map to a read. The actual decoder drives one commit and one exact response.

**Watch for:** A successful shutdown(SHUT_WR) permits reading the response; do not close both directions before reading.

**Check:** What does the split prove about the OS stream?

1. It preserves two original message-sized reads.
2. It always merges both writes into one read.
3. Neither boundary is guaranteed; the application decoder handles both.

<details><summary>Answer</summary>

Neither boundary is guaranteed; the application decoder handles both.. The decoder tracks bytes across arbitrary received chunks.

</details>

**Try:** Edit the example in Browser Linux.  Change cut=1 to cut=8; expect sent_parts=8,35 and unchanged reply/frames/eof.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.
- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

Native source: `native/examples/local-db-service-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=local-db-service-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.
