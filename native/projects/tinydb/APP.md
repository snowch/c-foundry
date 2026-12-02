# TinyDB checkpoint 8 — assemble your own application

Your seven earlier learner modules remain the implementation. Add app.c
as the thin coordinator. The application owns one initialized logical
table; a range action builds a new pager, index and plan from that table.
No cached snapshot, raw pointer into an old page, or second logical table
persists across actions.

## Predict the assembled journey

The independent application caller inserts these actual SQL statements:

```sql
INSERT INTO people VALUES (30, 'Ada', 90);
INSERT INTO people VALUES (10, 'Lin', 80);
INSERT INTO people VALUES (50, 'Eve', 70);
SELECT * FROM people WHERE id = 10;
```

Predict the insertion order and selected row. Reject a duplicate ID, score
101 and a missing semicolon without changing the table. SELECT 42 is missing:
the previously selected row stays unchanged. No extra SQL grammar is offered.

A separate typed range action asks [10,30]. Predict sorted copied rows for
forced SCAN and INDEX, then AUTO. On this table the scan estimate is 3 and
the index estimate 1 leaf + 4 keys + min(21,3) = 8. AUTO selects SCAN.
Actual proxy counts are three scan rows versus one index API call. These
counts omit snapshot construction/validation and are not measured speed.

Save TDB3, verify exact independent bytes and load a fresh initialized
application. The format is defined in PERSISTENCE.md. Successful close is
not atomic save or physical durability; a failed save may leave partial file
bytes. Failed load preserves the current logical rows.

Recover against the same immutable saved base with the independent TDL1
bytes in app-tests.c: BEGIN 1; UPDATE 30 to Ada91; DELETE 10; COMMIT 1;
BEGIN 2; INSERT 42/Eve70, with no commit yet. Predict the result at offset
44 (complete open tail), 46 (short final commit record) and 47 (second
commit complete). At 44 and 46 only the first committed transaction
publishes: 30/Ada91,50/Eve70. At 47, 42/Eve70 becomes visible. A new range
must use the updated table and sort copied rows [30,42,50]. An invalid
complete commit preserves both logical rows and prior recovery metadata.
Now start from the same saved base with a different transaction (ID 5):
UPDATE 50 to Eve72, DELETE 30, INSERT 22/Bo88, COMMIT. Predict the
insertion order, sorted range and commit count before looking at the
independent transfer bytes in the caller. These bytes are a teaching
replay fixture, not a real disk crash.

## Implement the collaborator boundary

Read app.h and each existing header. Use db_parse then db_execute for the
two SQL actions. Construct a pager with db_pack_pages, use db_index_build,
db_plan_create and db_plan_execute for each new range. Keep tentative output
local until success; APP_RANGE_PACK carries the actual page status,
APP_RANGE_INDEX/PLAN/EXECUTE the corresponding DbStatus, and
APP_RANGE_ARGUMENT rejects invalid requests. Preserve DbFileStatus and
DbRecoveryStatus in separate save/load/recover actions. Distinguish
recoverable short/open tails from invalid logs or base failures.

Use the actual learner files, not a hidden reference or a duplicate mock
backend. The independent caller verifies the named rows, byte fixture,
status domains, estimated/actual proxy work and unchanged outputs on
failure, plus a separate full/empty table journey. The scratch check
independently substitutes each unfinished module and introduces wrong
application policies. No learner file is overwritten.

From the course root, run the learner implementation and explicit reference separately:

```sh
make project PROJECT=tinydb-app
make project PROJECT=tinydb-app REFERENCE=1
make project PROJECT=tinydb-app CC=clang
python3 tools/check_tinydb_app.py --compiler gcc
```

Retain your edited module and all earlier learner modules in the current
archive; restore into a separate workspace before rerunning the project.
This module is not a SQL server;
networking, concurrency, vectorization and physical performance remain
separate later milestones.
