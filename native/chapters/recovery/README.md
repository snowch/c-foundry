# Chapter 29: Transactions and recovery

Part 6: Make the database faster and more reliable. Teaching baseline: C17.

Separate a transaction’s private working state from logical publication, enforce single-writer admission in a sequential model, then replay complete matching log commits. ACID names distinct guarantees; struct copies are not thread-safe atomic operations or durable commits. The native POSIX sync/readback demonstration and portable in-memory prefix model do not certify crash or power-loss durability.

## Outcomes

- Apply transaction changes atomically to a single-writer in-memory state.
- Explain write-ahead ordering and durable commit records.
- Replay committed records while ignoring an incomplete tail.

## 29.1 Atomicity, consistency, isolation, and durability

ACID distinguishes atomicity, consistency, isolation and durability; each has its own contract.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

Atomicity means changes take effect together or not at all; consistency means correct transactions preserve required invariants; isolation constrains concurrent observations/interference; durability means acknowledged committed changes survive failures covered by the storage contract. Here begin copies the live table to working, update edits only working, commit publishes both rows, and rollback makes the private copy inactive. The database tracks one borrowed writer handle. Schema operations are checked; callers must use the API, keep both objects alive and unmoved during admission, and serialize all access. No threads, SQL transaction syntax or persistence is implemented. Struct assignment is a single logical publication in this sequential model, not a C atomic or durable operation.

### main.c

```c
#include "tx.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  Database db={.live={.count=0}};
  if(!insert_row(&db.live,(Row){1,"Ada",90})||!insert_row(&db.live,(Row){2,"Grace",80}))return 1;
  Transaction tx={.active=false};
  if(!begin(&tx,&db)||!update(&tx,1,1)||!update(&tx,2,2))return 1;
  printf("working=%" PRIu32 ",%" PRIu32 " live=%" PRIu32 ",%" PRIu32 "\n",
         tx.working.rows[0].score,tx.working.rows[1].score,db.live.rows[0].score,db.live.rows[1].score);
  rollback(&tx);
  printf("after_rollback=%" PRIu32 ",%" PRIu32 "\n",db.live.rows[0].score,db.live.rows[1].score);
  if(!begin(&tx,&db)||!update(&tx,1,95)||!update(&tx,2,85)||!commit(&tx))return 1;
  printf("after_commit=%" PRIu32 ",%" PRIu32 "\n",db.live.rows[0].score,db.live.rows[1].score);
  return 0;
}
```

### tx.h

```c
#ifndef TX_H
#define TX_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
enum { TABLE_CAP=8 };
typedef struct { uint32_t id;char name[32];uint32_t score; } Row;
typedef struct { Row rows[TABLE_CAP];size_t count; } Table;
typedef struct Transaction Transaction;
typedef struct { Table live;Transaction *writer; } Database;
struct Transaction { Table working;Database *db;bool active; };
bool insert_row(Table *t,Row row);
bool begin(Transaction *tx,Database *db);
bool update(Transaction *tx,uint32_t id,uint32_t score);
bool commit(Transaction *tx);
void rollback(Transaction *tx);
#endif
```

### tx.c

```c
#include "tx.h"
#include <string.h>

bool insert_row(Table *t,Row row) {
  if(!row.id||!row.name[0]||!memchr(row.name,0,sizeof row.name)||t->count>=TABLE_CAP)return false;
  for(size_t i=0;i<t->count;++i)if(t->rows[i].id==row.id)return false;
  t->rows[t->count++]=row;return true;
}
bool begin(Transaction *tx,Database *db) {
  if(tx->active||db->writer)return false;
  tx->working=db->live;tx->db=db;tx->active=true;
  db->writer=tx;return true;
}
static bool owns(const Transaction *tx) {
  return tx->active&&tx->db&&tx->db->writer==tx;
}
bool update(Transaction *tx,uint32_t id,uint32_t score) {
  if(!owns(tx))return false;
  for(size_t i=0;i<tx->working.count;++i)if(tx->working.rows[i].id==id){
    tx->working.rows[i].score=score;return true;
  }
  return false;
}
bool commit(Transaction *tx) {
  if(!owns(tx))return false;
  tx->db->live=tx->working;
  tx->db->writer=NULL;tx->db=NULL;tx->active=false;
  return true;
}
void rollback(Transaction *tx) {
  if(owns(tx))tx->db->writer=NULL;
  tx->db=NULL;tx->active=false;
}
```

**Predict before running:** Which two working values change before rollback, and which two live values stay visible?

Output:

```text
working=1,2 live=90,80
after_rollback=90,80
after_commit=95,85
```

Two tentative updates change working scores to 1 and 2 while live stays 90 and 80. Rollback clears ownership without publishing or promising erased bytes. A second transaction changes both scores to 95 and 85 and commits; the live rows now contain both changes.

**Original two-row transaction boundaries**

| Boundary | Working scores | Live scores |
| --- | --- | --- |
| First tentative edit | 1, 2 | 90, 80 |
| Rollback | inactive copy | 90, 80 |
| Second commit | inactive copy | 95, 85 |

**Watch for:** Passing a rollback test does not establish the other ACID properties.

**Check:** Does this memory-only rollback guarantee durability?

1. No
2. Yes

<details><summary>Answer</summary>

No. Process memory can disappear without a persistent recovery protocol.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recovery/1). Change update(&tx,1,1) to update(&tx,1,50). Predict working=50,2 live=90,80 and unchanged rollback/second commit. Restore; replace the first rollback(&tx); with if(!commit(&tx))return 1; and rename after_rollback= to after_first_commit=. Both tentative scores become visible together; the later transaction still commits 95,85.

**Extend the example:** Use the independent transaction fixture to check all logical row fields, rejected lifecycle transitions and a failed update that leaves the transaction active rather than auto-aborting. In checkpoint 7, distinguish a transaction's working rows from the durable bytes supplied to replay. At prefix 31, name the two edited working rows and the two unchanged visible base rows.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.
- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.

**Optional further reading (internet required):**

- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)
- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)

Native source: `native/examples/recovery-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recovery-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 29.2 A single-writer transaction model

A single-writer policy admits at most one active mutation owner per database, across the entire transaction lifecycle.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

begin rejects an already active handle and rejects another handle while db.writer is occupied. The pointer identifies the admitted writer. commit and rollback release it; rollback of an inactive nonowner cannot release another writer. This is sequential admission, not a mutex or thread-safe global registry. A real concurrent service needs synchronization over all accesses and a reader-visibility policy. Without database-level admission, two separate handles could copy the same old live state and later publish competing copies even if individual calls were sequential.

### main.c

```c
#include "tx.h"
#include <stdio.h>

int main(void) {
  Database db={.live={.count=0}};
  Transaction first={.active=false},second={.active=false};
  bool admitted=begin(&first,&db);
  bool nested=begin(&first,&db);
  bool overlap=begin(&second,&db);
  printf("first=%d nested=%d competing=%d live_rows=%zu\n",
         admitted,nested,overlap,db.live.count);
  rollback(&first);
  bool next=begin(&second,&db);
  printf("after_release=%d\n",next);
  rollback(&second);
  return 0;
}
```

### tx.h

```c
#ifndef TX_H
#define TX_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
enum { TABLE_CAP=8 };
typedef struct { uint32_t id;char name[32];uint32_t score; } Row;
typedef struct { Row rows[TABLE_CAP];size_t count; } Table;
typedef struct Transaction Transaction;
typedef struct { Table live;Transaction *writer; } Database;
struct Transaction { Table working;Database *db;bool active; };
bool insert_row(Table *t,Row row);
bool begin(Transaction *tx,Database *db);
bool update(Transaction *tx,uint32_t id,uint32_t score);
bool commit(Transaction *tx);
void rollback(Transaction *tx);
#endif
```

### tx.c

```c
#include "tx.h"
#include <string.h>

bool insert_row(Table *t,Row row) {
  if(!row.id||!row.name[0]||!memchr(row.name,0,sizeof row.name)||t->count>=TABLE_CAP)return false;
  for(size_t i=0;i<t->count;++i)if(t->rows[i].id==row.id)return false;
  t->rows[t->count++]=row;return true;
}
bool begin(Transaction *tx,Database *db) {
  if(tx->active||db->writer)return false;
  tx->working=db->live;tx->db=db;tx->active=true;
  db->writer=tx;return true;
}
static bool owns(const Transaction *tx) {
  return tx->active&&tx->db&&tx->db->writer==tx;
}
bool update(Transaction *tx,uint32_t id,uint32_t score) {
  if(!owns(tx))return false;
  for(size_t i=0;i<tx->working.count;++i)if(tx->working.rows[i].id==id){
    tx->working.rows[i].score=score;return true;
  }
  return false;
}
bool commit(Transaction *tx) {
  if(!owns(tx))return false;
  tx->db->live=tx->working;
  tx->db->writer=NULL;tx->db=NULL;tx->active=false;
  return true;
}
void rollback(Transaction *tx) {
  if(owns(tx))tx->db->writer=NULL;
  tx->db=NULL;tx->active=false;
}
```

**Predict before running:** Can a different handle begin while the first owns the database?

Output:

```text
first=1 nested=0 competing=0 live_rows=0
after_release=1
```

First begin admits the first handle. Nested begin on that same handle and begin from the second handle both reject. Rollback of the owner releases the database and the next begin succeeds.

**Original sequential writer admission**

| Operation | Result | Database owner |
| --- | --- | --- |
| First begin | true | first |
| Repeated begin | false | first |
| Competing second | false | first |
| Rollback first | released | none |
| Begin second | true | second |

**Watch for:** A comment saying single writer does not synchronize multiple clients.

**Check:** What must the surrounding service enforce?

1. Only a per-thread local variable name
2. Exclusive mutation ownership

<details><summary>Answer</summary>

Exclusive mutation ownership. The same live state must not be concurrently mutated through independent handles.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recovery/2). Insert rollback(&first); immediately before bool overlap=begin(&second,&db);. Rename competing= to after_early_release=. Predict that the second handle starts now (1); the later begin on already active second returns 0. Explain why the subsequent rollback of inactive first cannot release second.

**Extend the example:** Restore. Use the independent fixture to verify two-handle ownership, wrong-state commit, repeated rollback and a new writer admitted after the owner finishes. There is no simultaneous thread execution. In the checkpoint 7 byte stream, the active transaction owns the staged table. Predict what a second BEGIN before COMMIT must do to the requested replay and the caller's prior destination.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: transactions (included in the explanation above) — Compare BEGIN, COMMIT, and ROLLBACK with the deliberately smaller transaction model.
- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.

**Optional further reading (internet required):**

- [SQLite documentation: transactions](https://www.sqlite.org/lang_transaction.html)
- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)

Native source: `native/examples/recovery-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recovery-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 29.3 BEGIN, COMMIT, and ROLLBACK

Begin admits a working transaction; commit publishes it; rollback ends it without publication. Specify wrong-state behavior.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

An initialized inactive handle can begin only if the database has no writer. commit succeeds only for the active owner, publishes working, releases ownership and clears its database pointer. rollback is an idempotent inactive reset, not a failure status. update rejects missing IDs or nonowners without changing working; a failed update does not automatically abort. The example checks each transition and shows live vs working sequentially. No log write, durable acknowledgement or concurrent isolation is implemented.

### main.c

```c
#include "tx.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  Database db={.live={.count=0}};
  if(!insert_row(&db.live,(Row){1,"Ada",90})||!insert_row(&db.live,(Row){2,"Grace",80}))return 1;
  Transaction tx={.active=false};
  bool idle_commit=!commit(&tx);
  if(!begin(&tx,&db)||!update(&tx,1,95)||!commit(&tx))return 1;
  printf("after_commit=%" PRIu32 "\n",db.live.rows[0].score);
  if(!begin(&tx,&db)||!update(&tx,1,0))return 1;
  printf("working=%" PRIu32 " live=%" PRIu32 "\n",tx.working.rows[0].score,db.live.rows[0].score);
  rollback(&tx);rollback(&tx);
  bool invalid=!commit(&tx);
  printf("committed_score=%" PRIu32 " invalid_commit=%d idle_commit=%d\n",db.live.rows[0].score,invalid,idle_commit);
  return 0;
}
```

### tx.h

```c
#ifndef TX_H
#define TX_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
enum { TABLE_CAP=8 };
typedef struct { uint32_t id;char name[32];uint32_t score; } Row;
typedef struct { Row rows[TABLE_CAP];size_t count; } Table;
typedef struct Transaction Transaction;
typedef struct { Table live;Transaction *writer; } Database;
struct Transaction { Table working;Database *db;bool active; };
bool insert_row(Table *t,Row row);
bool begin(Transaction *tx,Database *db);
bool update(Transaction *tx,uint32_t id,uint32_t score);
bool commit(Transaction *tx);
void rollback(Transaction *tx);
#endif
```

### tx.c

```c
#include "tx.h"
#include <string.h>

bool insert_row(Table *t,Row row) {
  if(!row.id||!row.name[0]||!memchr(row.name,0,sizeof row.name)||t->count>=TABLE_CAP)return false;
  for(size_t i=0;i<t->count;++i)if(t->rows[i].id==row.id)return false;
  t->rows[t->count++]=row;return true;
}
bool begin(Transaction *tx,Database *db) {
  if(tx->active||db->writer)return false;
  tx->working=db->live;tx->db=db;tx->active=true;
  db->writer=tx;return true;
}
static bool owns(const Transaction *tx) {
  return tx->active&&tx->db&&tx->db->writer==tx;
}
bool update(Transaction *tx,uint32_t id,uint32_t score) {
  if(!owns(tx))return false;
  for(size_t i=0;i<tx->working.count;++i)if(tx->working.rows[i].id==id){
    tx->working.rows[i].score=score;return true;
  }
  return false;
}
bool commit(Transaction *tx) {
  if(!owns(tx))return false;
  tx->db->live=tx->working;
  tx->db->writer=NULL;tx->db=NULL;tx->active=false;
  return true;
}
void rollback(Transaction *tx) {
  if(owns(tx))tx->db->writer=NULL;
  tx->db=NULL;tx->active=false;
}
```

**Predict before running:** Which value remains visible after the second transaction rolls back?

Output:

```text
after_commit=95
working=0 live=95
committed_score=95 invalid_commit=1 idle_commit=1
```

A commit before begin is rejected. First transaction publishes 95. A second working score becomes 0 while live remains 95; two rollbacks are harmless and a subsequent commit rejects. Prints are separate from the lifecycle calls.

**Original publication and lifecycle**

| Stage | Working Ada score | Live Ada score |
| --- | --- | --- |
| First commit | inactive copy | 95 |
| Second tentative update | 0 | 95 |
| Repeated rollback | inactive copy | 95 |

**Watch for:** A failed durable commit must not be reported as successful merely because the working copy is valid.

**Check:** In the original program, a score of 95 is committed and a later tentative zero is rolled back. Which score remains live?

1. The earlier committed 95
2. The later tentative zero

<details><summary>Answer</summary>

The earlier committed 95. Rollback never publishes its private working table.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recovery/3). Change update(&tx,1,95) to update(&tx,1,50). Predict after_commit=50, working=0 live=50 and final committed_score=50 with both invalid indicators 1.

**Extend the example:** Restore. Replace the first combined checked begin/update/commit line with if(!begin(&tx,&db))return 1; then bool missing=!update(&tx,99,1); then printf("missing=%d active=%d\n",missing,tx.active); and then if(!update(&tx,1,95)||!commit(&tx))return 1;. Expect missing=1 active=1, followed by the original outputs. The independent fixture checks all fields. Before writing recovery.c, mark the exact commit boundary in the checkpoint 7 fixture. Describe what an open transaction leaves visible and why malformed input leaves both caller outputs unchanged.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: transactions (included in the explanation above) — Compare BEGIN, COMMIT, and ROLLBACK with the deliberately smaller transaction model.
- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.

**Optional further reading (internet required):**

- [SQLite documentation: transactions](https://www.sqlite.org/lang_transaction.html)
- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)

Native source: `native/examples/recovery-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recovery-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 29.4 Write-ahead logging

A write-ahead protocol requires dependent log records to be durable before dependent data pages, and synchronization of the matching commit before durable acknowledgement.

The redo record is eight bytes: kind at 0, nonzero ID at 1, reserved zero bytes 2–3, and little-endian uint32_t at 4–7. BEGIN/COMMIT have zero payload; encoder checks kind/ID and field policy. POSIX sync_log calls fwrite, fflush (C buffered output to host) and fsync(fileno(f)) in that order; fileno obtains the stream’s descriptor. Failure short-circuits later calls. The starter writes 24 bytes to a temporary stream and checks exact readback, EOF, replay and fclose before its success line. This checks actual readback bytes on the supported host/guest, not persistent named recovery after a crash or physical durability. A real protocol must specify persistent path, log/data ordering, failures and acknowledgements; no data page is written here.

### main.c

```c
#include "wal.h"
#include "sync.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>

int main(void) {
  FILE *f=tmpfile();
  if(!f)return 1;
  unsigned char bytes[24],readback[24];
  if(!log_record(bytes,BEGIN_REC,1,0)||!log_record(bytes+8,SET_REC,1,42)||
     !log_record(bytes+16,COMMIT_REC,1,0)||
     !sync_log(f,bytes,sizeof bytes,&posix_ops)||
     fseek(f,0,SEEK_SET)!=0||
     fread(readback,1,sizeof readback,f)!=sizeof readback||
     fgetc(f)!=EOF||ferror(f)) {fclose(f);return 1;}
  Replay r=recover(readback,sizeof readback,0);
  bool equal=memcmp(bytes,readback,sizeof bytes)==0;
  if(fclose(f)!=0||!equal||r.status!=REPLAY_OK)return 1;
  printf("sync_calls_succeeded readback=%d value=%" PRIu32 "\n",equal,r.value);
  return 0;
}
```

### wal.h

```c
#ifndef WAL_H
#define WAL_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <limits.h>
_Static_assert(CHAR_BIT==8,"log requires eight-bit bytes");
enum { BEGIN_REC=1,SET_REC=2,COMMIT_REC=3,LOG_BYTES=8 };
typedef enum { REPLAY_OK,SHORT_TAIL,OPEN_TX,INVALID_RECORD } ReplayStatus;
typedef struct { uint32_t value;size_t stop;ReplayStatus status; } Replay;
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value);
Replay recover(const unsigned char *log,size_t length,uint32_t base);
const char *replay_name(ReplayStatus status);
#endif
```

### wal.c

```c
#include "wal.h"
#include <string.h>

static void put32(unsigned char *out,uint32_t value) {
  for(unsigned i=0;i<4;++i)out[i]=(unsigned char)(value>>(8*i));
}
static uint32_t get32(const unsigned char *in) {
  uint32_t value=0;
  for(unsigned i=0;i<4;++i)value|=(uint32_t)in[i]<<(8*i);
  return value;
}
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value) {
  if(kind<BEGIN_REC||kind>COMMIT_REC||!tx||tx>255||
     (kind!=SET_REC&&value!=0))return false;
  unsigned char bytes[LOG_BYTES]={0};
  bytes[0]=(unsigned char)kind;bytes[1]=(unsigned char)tx;put32(bytes+4,value);
  memcpy(out,bytes,LOG_BYTES);
  return true;
}
Replay recover(const unsigned char *log,size_t length,uint32_t base) {
  unsigned active=0;uint32_t pending=base;
  size_t at=0;
  while(length-at>=LOG_BYTES){
    const unsigned char *r=log+at;
    uint32_t value=get32(r+4);
    if(!r[1]||r[2]||r[3]||(r[0]!=SET_REC&&value!=0))
      return (Replay){base,at,INVALID_RECORD};
    if(r[0]==BEGIN_REC){
      if(active)return (Replay){base,at,INVALID_RECORD};
      active=r[1];pending=base;
    }else if(r[0]==SET_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      pending=value;
    }else if(r[0]==COMMIT_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      base=pending;active=0;
    }else return (Replay){base,at,INVALID_RECORD};
    at+=LOG_BYTES;
  }
  return (Replay){base,at,at!=length?SHORT_TAIL:active?OPEN_TX:REPLAY_OK};
}
const char *replay_name(ReplayStatus status) {
  const char *names[]={"ok","short tail","open transaction","invalid record"};
  return names[status];
}
```

### sync.h

```c
#ifndef SYNC_H
#define SYNC_H
#include <stdbool.h>
#include <stdio.h>
#include <stddef.h>
typedef struct {
  bool (*write)(FILE*,const unsigned char*,size_t);
  bool (*flush)(FILE*);
  bool (*sync)(FILE*);
} SyncOps;
extern const SyncOps posix_ops;
bool sync_log(FILE *f,const unsigned char *bytes,size_t n,const SyncOps *ops);
#endif
```

### sync.c

```c
#define _POSIX_C_SOURCE 200809L
#include "sync.h"
#include <unistd.h>

static bool write_all(FILE *f,const unsigned char *data,size_t n) {return fwrite(data,1,n,f)==n;}
static bool flush_all(FILE *f) {return fflush(f)==0;}
static bool sync_file(FILE *f) {return fsync(fileno(f))==0;}
const SyncOps posix_ops={write_all,flush_all,sync_file};
bool sync_log(FILE *f,const unsigned char *bytes,size_t n,const SyncOps *ops) {
  return ops->write(f,bytes,n)&&ops->flush(f)&&ops->sync(f);
}
```

**Predict before running:** Which buffer does recover receive after the stream checks?

Output:

```text
sync_calls_succeeded readback=1 value=42
```

BEGIN, SET42, COMMIT encode 24 bytes. All write/flush/sync calls must succeed before seeking back and reading those same bytes. Recovery receives the readback array, not the original encoding buffer; successful close and equal bytes precede the success line.

**Actual checked temporary-stream path**

| Stage | Bytes or state | Check |
| --- | --- | --- |
| Encode | 24 bytes | three valid records |
| Write / flush / sync | temporary stream | all return success |
| Seek / read | readback array | 24 equal bytes and EOF |
| Replay / close | value 42 | status ok and successful close |

**Watch for:** fflush alone moves bytes to the operating-system interface; it is not equivalent to a platform durable-sync operation.

**Check:** When may a durable commit be acknowledged under this protocol?

1. Immediately after writing a private memory copy
2. After its required log synchronization succeeds

<details><summary>Answer</summary>

After its required log synchronization succeeds. Recovery must be able to find a durable commit record before success is promised.

</details>

**Try:** Edit the example in Browser Linux.  Open native/examples/recovery-4/main.c in Browser Linux, change SET_REC,1,42 to SET_REC,1,17, and Run edited source in Linux. Predict sync_calls_succeeded readback=1 value=17, conditional on successful calls.

**Extend the example:** Run the native contract: injected write/flush/sync failures stop the sequence without successful acknowledgement; an independent named temporary fixture is closed, reopened, read and replayed. These are controlled tests, not a physical crash simulation. For checkpoint 7, list what enters db_load and what bytes enter replay. Identify which operation checks a real stream and which one checks a prepared in-memory prefix.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.
- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.
- [Read fsync(2)](../../manuals/fsync.2.txt) (included) — Compare an OS synchronization request with C stream flushing; read filesystem-specific limitations.

**Optional further reading (internet required):**

- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)
- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)

**Use the documentation (optional):** Does a successful fflush alone establish that a committed record survives power loss?

<details><summary>Compare your answer</summary>

No. fflush addresses C stream buffering. Durable commit needs a host/storage protocol and explicit failure assumptions; read how the reference separates these layers.

</details>

Native source: `native/examples/recovery-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recovery-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 29.5 Recovery after an interrupted write

Replay only complete valid transactions. A short final record or unfinished transaction does not publish tentative changes in this model.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

recover reads complete eight-byte records from a valid initialized input range. BEGIN opens one transaction, SET replaces pending, matching COMMIT publishes to base. Invalid kind, ID, reserved bytes, illegal BEGIN/COMMIT payload or mismatched lifecycle stops at that record with invalid status. A partial final record reports short tail; exact end with active transaction reports open transaction; a complete committed end reports ok. stop is the start of the unprocessed record or the processed length at exact end. Replay of absolute SET history against the same base is deterministic/idempotent for this bounded model, not general increment/interleaving recovery. There is no checksum or physical crash simulation.

### main.c

```c
#include "wal.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  unsigned char log[40];
  if(!log_record(log,BEGIN_REC,1,0)||!log_record(log+8,SET_REC,1,10)||
     !log_record(log+16,COMMIT_REC,1,0)||!log_record(log+24,BEGIN_REC,2,0)||
     !log_record(log+32,SET_REC,2,99))return 1;
  Replay all=recover(log,sizeof log,0);
  size_t prefix=19;
  if(prefix>sizeof log){puts("invalid prefix");return 0;}
  Replay r=recover(log,prefix,0);
  printf("committed=%" PRIu32 " status=%s stop=%zu\n",all.value,replay_name(all.status),all.stop);
  printf("prefix=%zu value=%" PRIu32 " status=%s stop=%zu\n",prefix,r.value,replay_name(r.status),r.stop);
  return 0;
}
```

### wal.h

```c
#ifndef WAL_H
#define WAL_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <limits.h>
_Static_assert(CHAR_BIT==8,"log requires eight-bit bytes");
enum { BEGIN_REC=1,SET_REC=2,COMMIT_REC=3,LOG_BYTES=8 };
typedef enum { REPLAY_OK,SHORT_TAIL,OPEN_TX,INVALID_RECORD } ReplayStatus;
typedef struct { uint32_t value;size_t stop;ReplayStatus status; } Replay;
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value);
Replay recover(const unsigned char *log,size_t length,uint32_t base);
const char *replay_name(ReplayStatus status);
#endif
```

### wal.c

```c
#include "wal.h"
#include <string.h>

static void put32(unsigned char *out,uint32_t value) {
  for(unsigned i=0;i<4;++i)out[i]=(unsigned char)(value>>(8*i));
}
static uint32_t get32(const unsigned char *in) {
  uint32_t value=0;
  for(unsigned i=0;i<4;++i)value|=(uint32_t)in[i]<<(8*i);
  return value;
}
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value) {
  if(kind<BEGIN_REC||kind>COMMIT_REC||!tx||tx>255||
     (kind!=SET_REC&&value!=0))return false;
  unsigned char bytes[LOG_BYTES]={0};
  bytes[0]=(unsigned char)kind;bytes[1]=(unsigned char)tx;put32(bytes+4,value);
  memcpy(out,bytes,LOG_BYTES);
  return true;
}
Replay recover(const unsigned char *log,size_t length,uint32_t base) {
  unsigned active=0;uint32_t pending=base;
  size_t at=0;
  while(length-at>=LOG_BYTES){
    const unsigned char *r=log+at;
    uint32_t value=get32(r+4);
    if(!r[1]||r[2]||r[3]||(r[0]!=SET_REC&&value!=0))
      return (Replay){base,at,INVALID_RECORD};
    if(r[0]==BEGIN_REC){
      if(active)return (Replay){base,at,INVALID_RECORD};
      active=r[1];pending=base;
    }else if(r[0]==SET_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      pending=value;
    }else if(r[0]==COMMIT_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      base=pending;active=0;
    }else return (Replay){base,at,INVALID_RECORD};
    at+=LOG_BYTES;
  }
  return (Replay){base,at,at!=length?SHORT_TAIL:active?OPEN_TX:REPLAY_OK};
}
const char *replay_name(ReplayStatus status) {
  const char *names[]={"ok","short tail","open transaction","invalid record"};
  return names[status];
}
```

**Predict before running:** What first prefix length publishes value 10?

Output:

```text
committed=10 status=open transaction stop=40
prefix=19 value=0 status=short tail stop=16
```

Bytes [0,24) contain BEGIN1, SET10, COMMIT1. The next sixteen contain BEGIN2 and SET99 with no COMMIT, so value remains 10 and status open transaction. Prefix length 19 ends after only three bytes of the first COMMIT; no commit was applied, value 0, stop16.

**Original first transaction’s visibility boundary**

| Prefix bytes | Recover value | Status |
| --- | --- | --- |
| 19 | 0 | short tail |
| 23 | 0 | short tail |
| 24 | 10 | ok |
| 25 | 10 | short tail |
| 40 | 10 | open transaction |

### Replay complete SET commits and ignore the unfinished transaction

Original log: committed value 10, then tentative value 99.

The original 40-byte log contains BEGIN1, SET10, COMMIT1, then BEGIN2 and SET99 without COMMIT2. Full replay returns 10 with open transaction status. A prefix of 19 bytes contains only a partial COMMIT1, so returns 0 with short tail.

In-memory prefix replay of absolute SET records; no physical crash, storage ordering or durability guarantee.

**Watch for:** Ignoring a torn tail is not a general policy for silently skipping corruption in the middle of a log.

**Check:** In the redo-log model, is a SET record alone enough to publish a transaction?

1. No, a valid matching COMMIT is required
2. Yes

<details><summary>Answer</summary>

No, a valid matching COMMIT is required. Tentative state remains separate until the commit boundary.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recovery/5). Change prefix=19 to prefix=24. Predict value=10 status=ok stop=24. Identify COMMIT occupying offsets 16–23. Repeat independently for 23,25 and40; inspect status as well as value.

**Extend the example:** Use the independent prefix fixture with all byte prefixes of two committed transactions and an incomplete third. Invalid full records report their stopping offsets and retain only earlier committed values. This models a byte prefix, not torn sectors or reordered writes. Trace checkpoint 7 at lengths 30, 34, 44 and 46. Use the declared record boundaries and predict named rows, tail status, commit count and stop offset before revealing the independent answers.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.
- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.

**Optional further reading (internet required):**

- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)
- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)

Native source: `native/examples/recovery-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recovery-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 29.6 Browser storage guarantees and their limits

A portable log replay algorithm is distinct from a browser host’s storage, completion and failure rules.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

This program replays a prepared in-memory byte array with and without its COMMIT; it makes no file write or IndexedDB/OPFS call. A host adapter must define storage ownership, successful completion, quota/error handling, restart recovery and acknowledgement before claiming durability. Lesson marks, editor drafts, inline temporary files, the browser-backed command workspace, Browser Linux guest files and exported copies are separate product data/lifetimes. Prior workspace transfer does not implement a C WAL or prove physical power-loss recovery.

### main.c

```c
#include "wal.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  unsigned char log[24];
  if(!log_record(log,BEGIN_REC,1,0)||!log_record(log+8,SET_REC,1,7)||
     !log_record(log+16,COMMIT_REC,1,0))return 1;
  size_t prefix=16;
  if(prefix>sizeof log){puts("invalid prefix");return 0;}
  Replay before=recover(log,prefix,0),after=recover(log,sizeof log,0);
  printf("prefix=%zu value=%" PRIu32 " status=%s after_commit=%" PRIu32 " status=%s\n",
         prefix,before.value,replay_name(before.status),after.value,replay_name(after.status));
  return 0;
}
```

### wal.h

```c
#ifndef WAL_H
#define WAL_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <limits.h>
_Static_assert(CHAR_BIT==8,"log requires eight-bit bytes");
enum { BEGIN_REC=1,SET_REC=2,COMMIT_REC=3,LOG_BYTES=8 };
typedef enum { REPLAY_OK,SHORT_TAIL,OPEN_TX,INVALID_RECORD } ReplayStatus;
typedef struct { uint32_t value;size_t stop;ReplayStatus status; } Replay;
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value);
Replay recover(const unsigned char *log,size_t length,uint32_t base);
const char *replay_name(ReplayStatus status);
#endif
```

### wal.c

```c
#include "wal.h"
#include <string.h>

static void put32(unsigned char *out,uint32_t value) {
  for(unsigned i=0;i<4;++i)out[i]=(unsigned char)(value>>(8*i));
}
static uint32_t get32(const unsigned char *in) {
  uint32_t value=0;
  for(unsigned i=0;i<4;++i)value|=(uint32_t)in[i]<<(8*i);
  return value;
}
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value) {
  if(kind<BEGIN_REC||kind>COMMIT_REC||!tx||tx>255||
     (kind!=SET_REC&&value!=0))return false;
  unsigned char bytes[LOG_BYTES]={0};
  bytes[0]=(unsigned char)kind;bytes[1]=(unsigned char)tx;put32(bytes+4,value);
  memcpy(out,bytes,LOG_BYTES);
  return true;
}
Replay recover(const unsigned char *log,size_t length,uint32_t base) {
  unsigned active=0;uint32_t pending=base;
  size_t at=0;
  while(length-at>=LOG_BYTES){
    const unsigned char *r=log+at;
    uint32_t value=get32(r+4);
    if(!r[1]||r[2]||r[3]||(r[0]!=SET_REC&&value!=0))
      return (Replay){base,at,INVALID_RECORD};
    if(r[0]==BEGIN_REC){
      if(active)return (Replay){base,at,INVALID_RECORD};
      active=r[1];pending=base;
    }else if(r[0]==SET_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      pending=value;
    }else if(r[0]==COMMIT_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      base=pending;active=0;
    }else return (Replay){base,at,INVALID_RECORD};
    at+=LOG_BYTES;
  }
  return (Replay){base,at,at!=length?SHORT_TAIL:active?OPEN_TX:REPLAY_OK};
}
const char *replay_name(ReplayStatus status) {
  const char *names[]={"ok","short tail","open transaction","invalid record"};
  return names[status];
}
```

**Predict before running:** Before the COMMIT record is complete, can a changed tentative value become visible?

Output:

```text
prefix=16 value=0 status=open transaction after_commit=7 status=ok
```

BEGIN and SET7 fill the first sixteen bytes but do not publish; all 24 bytes include COMMIT and publish 7. Both replays use only memory. No browser storage is tested.

**Watch for:** Do not label a successful browser download or a saved editor draft as an atomic database transaction.

**Check:** Does saving lesson progress in localStorage make a C program’s log durable?

1. Yes
2. No

<details><summary>Answer</summary>

No. Lesson progress is unrelated to the C log and its host persistence protocol.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recovery/6). Change SET_REC,1,7 to SET_REC,1,12. Predict prefix value 0 and after_commit=12. Restore and choose prefix 15,16,23,24 in separate runs; only the complete commit publishes.

**Extend the example:** Design a host adapter naming file/log owner, acknowledgement boundary, quota errors, restart and export behavior. Do not claim a guarantee until it is implemented and verified under that host’s failure contract. Save your seven current guest modules and restore them in a separate fresh guest. Run the recovery contract again. A restored work archive verifies this course's exchange path. Actual database crash guarantees require separate storage tests.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.
- Course notes: WebAssembly concepts (included in the explanation above) — Distinguish source code, a Wasm module, and the host/runtime that supplies its environment.

**Optional further reading (internet required):**

- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)
- [WebAssembly concepts](https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts)

Native source: `native/examples/recovery-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recovery-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Validate in-memory transaction lifecycle and committed redo prefixes; design host persistence separately, and integrate replay into your TinyDB project.

1. Choose Open Browser Linux below and run make check-examples PART=6. Inspect native/chapters/recovery/tx-contract.c, native/chapters/recovery/wal-contract.c and native/chapters/recovery/sync-contract.c in the source editor. These check exclusive sequential writer admission, full row fields, independent log bytes and every prefix, POSIX call failure order and controlled named-file readback. Look for PASS transaction contract, PASS sync contract; failures=3 readback=1 and PASS WAL contract; prefixes=73.
2. To run the WAL fixture inline below, replace only main.c with native/chapters/recovery/wal-contract.c, leaving wal.h/wal.c intact. Run code and expect WAL contract passed; prefixes=73, then Reset. Compare independently expected values/statuses at each byte boundary including two commits and partial third.
3. Specify a proposed browser host adapter with storage owner, acknowledgement, quota/error handling, restart, crash and export limits; do not infer any of those guarantees from the portable in-memory test.
4. At the TinyDB capstone, predict four checkpoint 7 prefixes and one independent DELETE/UPDATE transaction. Use your existing table and persistence modules to publish only complete commits. Run make project PROJECT=tinydb-recovery with all seven learner modules, then verify a fresh restore of those edited files.

### Check your work

- Verify full logical state across lifecycle rejection and both row updates, distinct log invalid/incomplete statuses and earlier committed values.
- A successful synchronization/readback test is not certification of physical durability or a real WAL-before-data protocol.
- After successful replay, rebuild pages and the index, then create and run a fresh plan. Check the ordered recovered rows and the old plan rejection with both old outputs intact.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=6
```

Chapter workspace command: `make chapter CHAPTER=recovery`.

Generated from dist/part6.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/recovery
