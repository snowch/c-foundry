# A single-writer transaction model

Complete Linux example, ready to edit and run in the browser terminal.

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

