# Atomicity, consistency, isolation, and durability

Complete Linux example, ready to edit and run in the browser terminal.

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

