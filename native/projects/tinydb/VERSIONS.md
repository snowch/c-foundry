# TinyDB checkpoint 14 — retained full-table versions and pins

Provisional successor of F3. Complete your earlier learner modules;
do not replace your own work with reference files.

A copied F3 snapshot owns its rows and needs no pin. In this bounded
retention exercise, the owner keeps at most three complete generation
copies and two reader pins. A pin records a slot, monotonic nonzero token
and exact generation; a returned DbOwnedSnapshot is still a full copy.
No row-level MVCC, borrowed pointer or physical performance claim.

## Predict concrete visibility

Start g0 with [(30,Ada,90),(10,Lin,80),(50,Eve,70)]. Pin A at g0.
Transaction 1 UPDATE30/Ada91, DELETE10, INSERT42/Bo88 publishes g1;
pin B at g1. Transaction 2 UPDATE42/Bo89 publishes g2.
A sees IDs 30,10 in storage order, sum170; B sees 30,42/88, sum179;
g2 sees sum180. A third transaction UPDATE42/Bo90 is valid as a table
mutation but retention-full while g0 and g1 are pinned; app/history
generation and success output must remain unchanged. Release A,
explicitly reclaim g0; g3 succeeds with [g1,g2,g3], sum181, while B
still sees sum179. Release B and reclaim; only g3 remains. An old full
copied snapshot still sees its own rows even after the pin is released.

## Implement actual history

Read versions.h and versions-tests.c. Start from actual immutable F3
DbOwnedSnapshot. Keep one live DbVersionedApp and complete immutable
generation copies. Stage the whole history and actual db_txn_apply on
a separate candidate. Compute conservative horizon as minimum active
pin, otherwise newest; reclaim only strictly older entries, preserving
at least newest existing version. Capacity failure or any transaction
failure discards the candidate, including private reclamation. Never
publish live rows before checking available history.

Use nonwrapping token and checked pin slot. A reused slot does not
validate an earlier token/generation. Failed stale read/end preserves
outputs and state. Two readers at one generation own distinct tokens.
A token limit of one permits deterministic exhaustion; handles belong
only to this owner's lifetime.

Run actual selected learner code:

    make project PROJECT=tinydb-versions
    make project PROJECT=tinydb-versions REFERENCE=1
    python3 tools/check_tinydb_f4.py --compiler gcc

Initial TODO failure is expected. Caller checks preceding typed
select/analytics on retained complete snapshots, literal generations
and row identities, capacity, stale handles and failure preservation.
Portable target links prior portable learner modules; checkpoint 13
POSIX coordinator remains separate. Continue to JOURNAL.md.
