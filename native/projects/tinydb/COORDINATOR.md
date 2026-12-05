# TinyDB checkpoint 13 — bounded copied request owner and parallel reads

Complete all twelve preceding learner modules and the POSIX threads,
coordination and isolation lessons. Implement coordinator.c against
coordinator.h. This module requires **POSIX pthreads**. On non-POSIX keep
the complete portable transaction, snapshot and existing analytics
/typed query APIs (checkpoint 12); do not claim a worker ran there.

## Admission, execution, replies and lifecycle

The opaque service owns an initialized versioned actual app, a mutex,
one condition variable and at most four reserved request/reply slots.
The separate start action lets us test capacity before scheduling.
Each admitted envelope count 1..4 is copied by value, not borrowed.
Invalid operations inside a well-sized envelope produce a transaction
error when the worker executes. Ticket identity is positive, monotonic
and distinct from the table's successful-publication generation. The
caller supplies a positive ticket ceiling, normally UINTMAX_MAX; a
small limit tests exhaustion without overflow.

Use a FIFO of slot indexes. One worker holds the mutex across private
staging and publication, publishes a distinct reply in the reserved slot,
and waits in a predicate loop when no work is queued and admission is
open. A reply continues occupying capacity until collected; freeing a
queue entry at execution is not the same as freeing a reserved response.
Offer never waits for space, but acquiring a contended mutex may block:
nonblocking admission policy is not a lock-free or wall-clock guarantee.
Collect(wait=false) is a try; collect(wait=true) checks a started worker
and waits on the predicate, not on an assumed schedule. Two collectors
for one ticket: at most one succeeds; stale ticket cannot consume another
reply. The output is preserved on all failed calls.

Close admission, drain admitted work, then join without holding the
mutex required by the worker. A separate lifecycle controller calls
start/close/join/destroy; all caller threads must finish their API calls before destruction. Forced pthread cancellation (including pthread_cancel while a caller waits on a condition variable) is not supported by this teaching contract; use cooperative close, drain, collect and join instead.
Destroy requires closed and joined (or never started), no reserved slots
and no live users. Allocation/init/create/lock errors return separate
codes, not fabricated DbStatus. Unexpected internal mutex/cond errors
under valid preconditions fail fast instead of continuing with uncertain
ownership. A failed actual join does not prove termination: retain
resources, do not free or use potentially live storage.

### Independent prediction

Use checkpoint 12's initial rows. Before start offer four transactions:
1. UPDATE30→91, DELETE10, INSERT42/Bo88.
2. UPDATE30→92 then duplicate INSERT42.
3. UPDATE42→89.
4. DELETE99.

Tickets [1,2,3,4]; fifth offer FULL. Mutate the caller's original request
after offer: copied service values stay unchanged. Start, close and join.
Predict outcomes [OK,DUPLICATE,OK,NOT_FOUND] and reply generations [1,1,2,2].
Collect in any order using identity. The independent actual reader thread
copies generation0 and waits on a separate condition predicate; after the
writer drains, it queries the unchanged old copy (sum170) and a new copy
(generation2, storage [30,50,42], sum180). No sleeps or scheduler order
assumptions. Close rejects new requests; completed uncollected replies still
reserve capacity. A collected slot may be reused with a new ticket; old
ticket is never valid again.

## Parallel read of one immutable snapshot

Use an owned snapshot, never the live mutable app pointer. Validate and
copy actual ID/score columns, then cut at floor((n/2)/4)*4 so batch masks
line up. For n<8 cut=0: ordinary analytics, no launched jobs. For the
nine-row checkpoint9 fixture and [80,90] cut4: left mask5 and count2/sum180,
right masks10,1 and count3/sum245. Compose [5,10,1], indices [0,2,5,7,8],
IDs [30,50,60,80,90], count5, sum425, min80, max90. Add the cut to right
local indices and cut/4 to mask destination positions. Combine min/max
only from present rows. Record exact snapshot generation. Separate
thread creation/join, packing, copied payload, validation and reductions
from physical measurement. No speed claim at sixteen rows.

After your checkpoint 13 learner-owned modules pass, the same
[checkpoint 11 benchmark](OPERATORS.md) can compare the whole serial
and parallel snapshot actions. From the repository root:

```sh
python3 tools/bench_tinydb_operators.py --parallel
python3 tools/bench_tinydb_operators.py --parallel --reference
# Optional native POSIX wall-clock observation, not Browser Linux timing:
python3 tools/bench_tinydb_operators.py --parallel --measure
```

The comparison uses initialized immutable owned snapshots at generation 7.
Predict count5/sum425/min80/max90 for the nine-row range above. A separate
three-row fixture [80,90,100] has count2/sum170/min80/max90 and cut0, so the
parallel action must report no launched two-job path. Four balanced
rotations of 64 actions check actual full outputs and immutability on
every action. The optional monotonic elapsed interval includes copies,
thread creation/join, reduction, full result check and observer cost.
This lifecycle wall-time is not the CPU-time used for the earlier operators;
do not claim a speedup from different clocks or compare different outputs.

Each of two jobs owns its own slice and result. If one creation fails,
join the actual successful job before release. If actual join fails,
quarantine the bounded heap storage instead of freeing possible live worker
context; return system error and stop safely. Test adapter never fakes a
failed join. It injects pre-acquisition allocation/init/create/lock failures
and collaborator result failure; its counters are atomic. No intentionally
racing test or scheduler timing assertion.

```sh
make project PROJECT=tinydb-coordinator
make project PROJECT=tinydb-coordinator REFERENCE=1
make project PROJECT=tinydb-coordinator CC=clang
python3 tools/check_tinydb_f3.py --compiler gcc
```

The test-only adapter compiles the selected actual coordinator.c once and
forwards real pthread and prior API calls. It is not a production API.
The native checker uses disposable learner edits and safe wrong-result
controls, never overwrites your source. Export coordinator.c and the full
thirteen-module archive, restore into a fresh separate Browser Linux
guest and rerun all thirteen contracts. A restored pthread build uses the
original compile/link path rather than broadening prior object-cache
eligibility. This is not a persistent transaction log, network service,
fairness or production isolation guarantee.

After checkpoint 13 passes, continue to VERSIONS.md and JOURNAL.md. Keep
your own completed coordinator.c; checkpoint 15 extends its same worker,
queue and mutex in optional journal mode. The plain target remains independent.
