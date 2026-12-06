# Chapter 78: Bounded local TinyDB service

Part 11: Advanced TinyDB. Teaching baseline: C17.

Add the final actual bounded local service over the same journaled single writer. It accepts only local connected sockets, dispatches existing grammar and reads owned snapshots. No remote endpoint, production database/network correctness or physical durability claim.

## Outcomes

- Dispatch bounded complete SQL to actual F4 journal owner or copied snapshot.
- Run finite local socketpair and IPv4 loopback comparisons with explicit shutdown.
- Distinguish acknowledgement, BUSY and committed-state uncertainty after I/O failure.

## 78.1 Dispatch SQL through the same journal owner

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

## 78.3 Serve two local clients with explicit ownership

Two real local clients observe committed state, not an unbounded daemon.

Revisit [a loopback listener and connected sockets](https://snowch.github.io/c-foundry/#/chapter/os-loopback/1): bind IPv4 127.0.0.1 to port zero using checked POSIX inet_pton, discover the actual assigned port, connect nonblocking to that endpoint, wait for accept readiness and close the listener. Also open an AF_UNIX pair. The actual service accepts at most two connected descriptors. Both request copied SELECT after a completed INSERT. There is no arbitrary host, fixed public port or external endpoint. Complete the learner module at [checkpoint 16](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-sixteen). This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.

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

#include <arpa/inet.h>
#include <netinet/in.h>
#include <poll.h>
#include <fcntl.h>
#include <errno.h>
static int tcp_pair(int fd[2]){
    int listener=socket(AF_INET,SOCK_STREAM,0);if(listener<0)return 0;
    struct sockaddr_in local={.sin_family=AF_INET};
    if(inet_pton(AF_INET,"127.0.0.1",&local.sin_addr)!=1)return 0;
    socklen_t n=sizeof local;if(bind(listener,(struct sockaddr *)&local,n)||listen(listener,1)||getsockname(listener,(struct sockaddr *)&local,&n)||!local.sin_port)return 0;
    fd[0]=socket(AF_INET,SOCK_STREAM,0);if(fd[0]<0||!socket_timeouts(fd[0]))return 0;
    int flags=fcntl(fd[0],F_GETFL);if(flags<0||fcntl(fd[0],F_SETFL,flags|O_NONBLOCK))return 0;
    if(connect(fd[0],(struct sockaddr *)&local,sizeof local)<0){
        if(errno!=EINPROGRESS)return 0;
        struct pollfd p={.fd=fd[0],.events=POLLOUT};if(poll(&p,1,3000)!=1)return 0;
        int error=0;socklen_t size=sizeof error;if(getsockopt(fd[0],SOL_SOCKET,SO_ERROR,&error,&size)||error)return 0;
    }
    if(fcntl(fd[0],F_SETFL,flags))return 0;
    struct pollfd p={.fd=listener,.events=POLLIN};if(poll(&p,1,3000)!=1||!(p.revents&POLLIN))return 0;
    fd[1]=accept(listener,NULL,NULL);return fd[1]>=0&&close(listener)==0;
}
int main(void){
    DbCoordinator *o=create("local-base.tdb",4096);if(!o)return 1;
    const char sql[]="INSERT INTO people VALUES (8, 'Lin', 10);";
    DbServicePayload ins={.length=sizeof sql-1};memcpy(ins.bytes,sql,ins.length);DbServiceResponse response;
    if(!db_service_dispatch(o,&ins,&response)||response.code!=WIRE_INSERT_OK)return 1;
    int a[2],b[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,a)||!socket_timeouts(a[0])||!tcp_pair(b))return 1;
    const unsigned char request[]="\0\x22""SELECT * FROM people WHERE id = 8;";
    if(!send_all(a[0],request,sizeof request-1)||!send_all(b[0],request,sizeof request-1)||shutdown(a[0],SHUT_WR)||shutdown(b[0],SHUT_WR))return 1;
    int fds[]={a[1],b[1]};DbServiceReport reports[2];unsigned char left[12],right[12];
    if(!db_service_serve_clients(o,fds,2,3000,reports)||!read_all(a[0],left,sizeof left)||!read_all(b[0],right,sizeof right)||close(a[0])||close(b[0]))return 1;
    printf("clients=2 replies=%zu,%zu same=%d score=%u\n",reports[0].responses,reports[1].responses,!memcmp(left,right,sizeof left),(unsigned)left[7]);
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

**Predict before running:** Show why an explicit pre-commit boundary removes scheduling dependence.

Output:

```text
clients=2 replies=1,1 same=1 score=10
```

Both copied SELECT responses contain the same committed row, independent of thread scheduling. The local listener closes before worker processing. Exceptional early returns in this standalone comparison rely on process-exit descriptor reclamation; the actual library explicitly closes its accepted descriptors.

**Watch for:** Localhost and finite fixture do not imply production security. A port number is not a message boundary, and readiness does not mean a complete frame.

**Check:** What is established by the two matching responses?

1. Both observed the same prior committed row in this bounded fixture.
2. A physical network latency benchmark and universal isolation guarantee.
3. Every possible concurrent schedule gives identical responses.

<details><summary>Answer</summary>

Both observed the same prior committed row in this bounded fixture.. The known prior commit and two owned reads make the fixture deterministic.

</details>

**Try:** Edit the example in Browser Linux.  Change the initial INSERT score10 to 11; expect score=11 and same=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read pthread_create(3)](../../manuals/pthread_create.3.txt) (included) — Read thread start arguments, error returns, and the required native threading environment.
- [Read pthread_cond_wait(3)](../../manuals/pthread_cond_wait.3.txt) (included) — Read the predicate-loop and mutex rules for waiting on a condition variable.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

Native source: `native/examples/local-db-service-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=local-db-service-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 78.4 Commit versus reply delivery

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

## Build it yourself

Complete the actual sixteenth learner module, not a toy replacement service.

1. Implement service.c actual parser dispatch through F4 journal coordinator, and SELECT on owned copies. Predict all four literal request/response pairs in SERVICE.md.
2. Run make project PROJECT=tinydb-service and retain independent complete row/status/generation/log checks. Distinguish BUSY vs DB_FULL, partial I/O and zero/partial acknowledgement.
3. Compare actual local socketpair and loopback fixtures, finite close/drain/join, checked checkpoint/restart and explicit read after unknown response. No external network target.
4. Export service.c and full sixteen-module source archive; restore in a fresh separate guest and rerun all sixteen ordinary module contracts, with F4 same-owner path.

### Check your work

- One success generation and one complete literal TDL1 transaction for the original four requests.
- The selected actual source and earlier modules build; reference never overwrites learner files. No physical durability or network benchmark claim.

Learner checkpoint command (runs the actual cumulative project contract):

```sh
make project PROJECT=tinydb-service
```

Chapter workspace command: `make chapter CHAPTER=local-db-service`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/local-db-service
