# BEGIN, COMMIT, and ROLLBACK

Complete Linux example, ready to edit and run in the browser terminal.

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

