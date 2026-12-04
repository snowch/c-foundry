# TinyDB checkpoint 12 — typed staged transactions and owned snapshots

Complete checkpoints 1–11 in your own tree. Use the actual table, assembled
app, copied analytics and typed operators. This is a **portable sequential
C17 core**, not the previous stand-alone transaction model, another SQL
grammar, a thread-safe operation, an MVCC store or durable commit.

## Predict and implement

Start from stored rows [(30,Ada,90),(10,Lin,80),(50,Eve,70)], generation 0.
Make a value copy of the initialized app and stage UPDATE 30/Ada/91,
DELETE 10 and INSERT 42/Bo/88 in order using db_update/db_delete/db_insert.
Only after every operation succeeds publish the complete candidate and
generation 1. A retained owned snapshot still has the original three rows.
Fresh storage order is [30,50,42]. The existing analytics [80,100] has old
IDs [30,10], sum170; fresh IDs [30,42], sum179. Typed F2 selection sorts
old IDs [10,30] and fresh [30,42], with full copied names and scores.

Now stage UPDATE30→92 followed by duplicate INSERT42. Predict which state
and success generation change before reading the caller: neither changes.
The failed second operation leaves the first staged update unpublished.
Reject the empty batch, more than four operations, invalid kind, ID,
name or score, missing row, full capacity and saturated generation.
INSERT/UPDATE inline names must terminate within their own arrays before
passing to table operations. DELETE uses ID only; ignored name/score do not
affect it. The caller owns initialized request and output storage.

Implement transaction.c from transaction.h. Initialize using the validated
actual prior app, generation0. Check generation==UINTMAX_MAX before adding
one. Stage the whole app value, not only row count. Return actual DbStatus
from the first failed collaborator. A success output generation is
updated only on success. Snapshot copies complete app and generation;
it is not a pointer or a refreshable view. No concurrent mutation of this
plain C value is permitted.

```sh
make project PROJECT=tinydb-transaction
make project PROJECT=tinydb-transaction REFERENCE=1
make project PROJECT=tinydb-transaction CC=clang
```

The ordinary command uses all twelve learner sources. The separate
reference is comparison only and does not overwrite your tree. The caller
tests literal original/fresh rows and both earlier query paths, rollback
after a valid first operation, full-table delete/insert order and preserved
pre-existing result bytes. Export transaction.c and all twelve edited
modules. Restore to a fresh separate session and rerun all twelve tests.

Next, on native POSIX or Browser Linux, read [COORDINATOR.md](COORDINATOR.md).
On non-POSIX use the portable owned snapshot and existing
db_app_analytics/db_app_select; there is no fake parallel path.
