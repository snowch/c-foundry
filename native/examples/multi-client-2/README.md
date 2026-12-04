# Transaction boundaries

Complete Linux example, ready to edit and run in the browser terminal.

## 60.2 Transaction boundaries

A transaction boundary must belong to a session, not merely to whichever request arrives next. Other clients cannot commit or mutate another client’s working state.

Also editable and runnable inline in the browser course.

This single-threaded owner model associates one active working value with a nonzero session ID. Begin takes ownership and copies committed to working. SET, COMMIT and ROLLBACK check active and matching owner before touching state. Four separate calls from session 2 are rejected while session 1 works; after each, compare owner, active, committed and working against a saved snapshot. Session 1 commits and releases ownership. Session 2 then obtains ownership, changes its private working value, rolls back, and leaves committed unchanged. No concurrency, disk log or disconnect timer is implemented in this fixture. The numeric session IDs are trusted internal labels under the serialized-owner precondition, not authenticated client identities. A real service must separately establish and validate the session identity at its boundary.

### main.c

```c
#include <stdbool.h>
#include <stdio.h>

typedef struct {
    unsigned owner;
    bool active;
    int committed, working;
} SessionDB;

bool tx_begin(SessionDB *db, unsigned session) {
    if (!session || db->active) return false;
    db->owner=session; db->working=db->committed; db->active=true;
    return true;
}
bool tx_set(SessionDB *db, unsigned session, int value) {
    if (!db->active || db->owner!=session) return false;
    db->working=value; return true;
}
bool tx_commit(SessionDB *db, unsigned session) {
    if (!db->active || db->owner!=session) return false;
    db->committed=db->working; db->active=false; db->owner=0;
    return true;
}
bool tx_rollback(SessionDB *db, unsigned session) {
    if (!db->active || db->owner!=session) return false;
    db->working=db->committed; db->active=false; db->owner=0;
    return true;
}
bool same_state(SessionDB a, SessionDB b) {
    return a.owner==b.owner && a.active==b.active &&
        a.committed==b.committed && a.working==b.working;
}
int main(void) {
    SessionDB db={0};
    bool zero_rejected=!tx_begin(&db,0);
    if (!tx_begin(&db,1) || !tx_set(&db,1,42)) return 1;
    SessionDB before=db;
    bool begin=!tx_begin(&db,2) && same_state(db,before);
    bool set=!tx_set(&db,2,99) && same_state(db,before);
    bool commit=!tx_commit(&db,2) && same_state(db,before);
    bool rollback=!tx_rollback(&db,2) && same_state(db,before);
    bool right=tx_commit(&db,1);
    printf("zero_rejected=%d other_begin=%d other_set=%d other_commit=%d other_rollback=%d\n",
           zero_rejected,begin,set,commit,rollback);
    printf("owner_committed=%d value=%d active=%d owner=%u\n",
           right,db.committed,db.active,db.owner);
    if (!tx_begin(&db,2) || !tx_set(&db,2,99)) return 1;
    bool rolled=tx_rollback(&db,2);
    printf("next_rollback=%d committed=%d working=%d active=%d owner=%u\n",
           rolled,db.committed,db.working,db.active,db.owner);
    return 0;
}
```

Output:

```text
zero_rejected=1 other_begin=1 other_set=1 other_commit=1 other_rollback=1
owner_committed=1 value=42 active=0 owner=0
next_rollback=1 committed=42 working=42 active=0 owner=0
```

The wrong-session calls leave every field unchanged. Session 1 publishes 42 and clears active/owner. Session 2 later starts, sets 99 and rolls back; both working and committed return to 42 with no active transaction. The flags mean rejection plus full state preservation, not just a Boolean return.

### Only the owning session may finish a transaction

Which logical state changes after each request?

Session 1 obtains ownership and sets working to 42 while committed remains 0. Every wrong-session operation preserves owner 1/active, committed 0 and working 42. Session 1 commits to 42 and releases ownership. Session 2 begins and sets working 99, then rolls back to committed 42 and releases ownership.

These rows are derived from the original source and the verified state-preservation checks, not a runtime trace. The fixture provides neither concurrent execution nor durable commit.

**Watch for:** Serializing individual requests does not automatically serialize a multi-request transaction under one owner.

**Check:** Can session 2 roll back the working value while session 1 owns it?

1. No: owner must match for every mutation or completion
2. Yes: any serialized request can finish the active transaction

<details><summary>Answer</summary>

No: owner must match for every mutation or completion. Serialization alone does not establish transaction ownership. Wrong-session operations preserve all four fields.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/multi-client/2). Change only tx_set(&db,1,42) to tx_set(&db,1,17). Run code: all rejection flags stay 1; owner_committed=1 value=17 active=0 owner=0; next_rollback=1 committed=17 working=17 active=0 owner=0. Identify the ownership check shared by SET, COMMIT and ROLLBACK.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: transactions (included in the explanation above) — Compare BEGIN, COMMIT, and ROLLBACK with the deliberately smaller transaction model.
- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: transactions](https://www.sqlite.org/lang_transaction.html)
- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

Native source: `native/examples/multi-client-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=multi-client-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

