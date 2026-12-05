# TinyDB checkpoint 15 — complete journal bytes and verified checkpoint

Complete versions.c. This portable owner uses the same F3 staged table
transactions and F4 retention, not another database or parser. Keep
prior eleven query modules, transaction, coordinator and versions.
On POSIX, final journal-owner extends your actual F3 coordinator.c
in optional DB_COORDINATOR_JOURNAL mode: one queue, one worker, one mutex,
one live union member, either plain F3 app or whole journal owner.
Ordinary checkpoint-13 build remains plain mode.

## Predict exact bytes and replay

Read RECOVERY.md and PERSISTENCE.md. Independent base TDB3, 24 bytes:

    54 44 42 33 01 02
    00 00 00 01 5a 03 41 64 61
    00 00 00 07 50 03 4c 69 6e

Rows 1/Ada90, 7/Lin80, generation0 separate owner metadata. Transaction
1 UPDATE1/Ada91 and INSERT42/Eve70; transaction 2 DELETE7. Literal TDL1:

    54 44 4c 31
    01 01 00
    03 01 00 01 00 00 00 5b 03 41 64 61
    02 01 00 2a 00 00 00 46 03 45 76 65
    05 01 00
    01 02 00
    04 02 00 07 00 00 00
    05 02 00

TDB3 row ID big-endian, TDL1 row ID little-endian. Never cast native
struct bytes onto format. Transaction ID 16-bit nonzero, increasing
within an active log, distinct from owner generation. Bound log to
4096 bytes. Stage all bytes BEGIN/ops/COMMIT before publication. Existing
F3 db_txn_apply validates semantics and retention; separately validate
representable encoded ID/score/name/length and remaining capacity.
Any error preserves state, generation, active bytes and output.

Use actual db_recover, not a new decoder. Predict independent prefixes:
length4 OK commits0 stop4; 30 SHORT_TAIL commits0 stop19; 34 OK commits1
stop34; 44 OPEN_TAIL commits1 stop44; 46 SHORT_TAIL commits1 stop44;
47 OK commits2 stop47. Only exact OK with complete stop offset
authorizes checkpoint, matching full named row order and checked
generation difference. Valid shorter complete prefix is ineligible
when current generation/rows differ.

## Verified candidate, not physical truncation

Caller owns fresh scratch candidate, distinct from immutable selected
base, no aliases/symlinks/competing writers. Never inject failures into
learner data. Reserve fresh path exclusively; save may fail partially.
Use actual db_save of exact replay then independent actual db_load,
full row/order equality. Only after complete verified success select
new path, set base_generation=current generation, reset **in-memory**
log to magic and next transaction ID1, return copied old path, generation
and log receipt. Candidate24 bytes:

    54 44 42 33 01 02
    00 00 00 01 5b 03 41 64 61
    00 00 00 2a 46 03 45 76 65

Old base/log preserved; reset length4; later UPDATE42/Eve71 yields
generation3/suffix22 with transaction ID1. Generation is not encoded
by TDB3, which has no checksum. Close is not durability. No disk log
truncation, crash atomic rename, physical crash guarantee or MVCC claim.

## Same owner, actual coordinator

After successful POSIX checkpoint13, extend your own completed
coordinator.c in optional journal mode. Use journal-coordinator.h:
journal-aware creation receives verified F3 owned snapshot/base;
same existing queue admission, worker and lock own all mutations.
Use union for plain/journal owner, not two live app masters. Worker
publishes complete db_journal_apply result under mutex. Journal-specific
replies distinguish history/log capacity from DB_FULL. Pin/read/release/
reclaim and diagnostic log copy use the same mutex, no escape pointers.
Snapshot remains earlier complete owned copy API. Closed admission,
drained worker, joined, all replies collected before checkpoint. A failed
join does not prove termination; retain resources.

    make project PROJECT=tinydb-journal
    make project PROJECT=tinydb-journal-owner
    make project PROJECT=tinydb-journal REFERENCE=1
    make project PROJECT=tinydb-journal-owner REFERENCE=1

Journal target portable, coordinator owner target POSIX pthreads only.
On non-POSIX use actual portable exclusive-owner functions, no fake
worker. Actual caller tests closed/drained/joined/destroyed F3 handoff
to F4 at nonzero generation, and same serialized worker with two pins,
version/log-full failure, reclaim, old/fresh snapshots, quiesced
verified checkpoint. No sleep-based schedule. Controlled partial save,
different valid candidate row, readback failure and existing
candidate reject; old selected bytes and receipt remain unchanged.

Export edited versions.c, journal.c and coordinator.c separately plus
complete learner archive. Restore in separate fresh matching guest,
verify source bytes and rerun prior project contracts plus new targets.
Do not unpack original bundle over learner work. Actual current-version
fresh offline guest verification mandatory after accepted-base integration.

Continue to checkpoint 16 in [SERVICE.md](SERVICE.md): an actual finite
local framed stream service offers INSERT to this same journal owner and
executes SELECT on a copied snapshot.
