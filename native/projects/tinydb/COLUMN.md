# TinyDB checkpoint 9 — filter a copied column snapshot

Prerequisites: complete checkpoints 1–8 and read the SIMD layout, selection,
and guarded dispatch chapters. Work in your own current C project tree.
The existing SQL grammar remains exactly INSERT and SELECT by ID. This new
action is a typed C function, not another SQL statement or a second backend.

## Predict before editing

The independent caller inserts IDs 30, 10, 50, 20, 40, 60, 70, 80, 90
with scores 90, 20, 90, 0, 100, 80, 79, 85, 80 through the assembled app.

Copy the ID and score columns in storage order, including equal scores with
distinct IDs. For an inclusive threshold of 80, predict the three masks
(bit 0 is the first row of each four-row batch), selected indices, IDs,
count and sum. The last batch contains only one valid row; absent lanes are
not rows. Compare your prediction against column-tests.c only after predicting.

Now update ID 10 to score 100 in the actual table. An earlier owned snapshot
does not change, but a new typed app action must see the update. The
independent caller checks both results. Another fixture has only three scores
0, 100, 99; predict selection for 100 and for 0. Empty returns count and sum
zero by this API's contract, not an SQL aggregate NULL rule.

## Build the module

Read column.h, table.h, app.h and column-tests.c. Implement column.c in your
own workspace. Check the row count before indexing, validate IDs, uniqueness,
bounded terminated nonempty names and scores before publishing a copied
snapshot. Validate a snapshot's count, IDs, score domain, mode and threshold
before publishing the result. A rejected input leaves the prior output bytes
unchanged. Use separate valid initialized storage; no overlapping arguments.
There is no row pointer or stale cached plan in the result.

For the portable C path, use four logical lanes, a loop over only the active
lanes and an unsigned mask. Emit matching indices as base + lane in original
storage order. Keep the sum unsigned; the maximum is 16 × 100. The explicit
portable path is required even on a machine with vector instructions. AUTO
may return SCALAR in a portable-only learner solution: the normal learner
command accepts it without special compiler flags. The label describes the
source implementation, not every emitted machine instruction. The
separate reference also uses SSE2 for full batches only on the compiled x86-64
baseline; it copies four int32_t scores into a vector, compares > threshold-1
and extracts lane bits. This guard is not a general runtime feature detector;
other targets and a forced-portable build use the scalar C implementation.
The explicit REFERENCE=1 caller separately requires the compiled SSE2 path
when supported. A second complete portable-only comparison source is
.reference/column-portable.c; it is not silently selected for your project.
A tail must never read beyond the logical rows. Compare full results, not
only masks or count. Both implementations pay validation, copy and collection
costs; no speedup is promised.

Run from the course root:

```sh
make project PROJECT=tinydb-column
make project PROJECT=tinydb-column REFERENCE=1
make project PROJECT=tinydb-column CC=clang
python3 tools/check_tinydb_column.py --compiler gcc
```

The last command compiles edited isolated module copies, tests the strict
reference and forced-portable variants, and runs the ordinary learner command
with a real pure C solution in a disposable tree, without a force macro.
It does not replace your learner source. It rejects strict instead
of inclusive equality, missing tails, lost batch offsets, reordered IDs,
stale snapshots, invalid partial output publication and misreported paths.
On supported x86-64 it also rejects a disabled reference specialization. The earlier modules
retain their own cumulative contract tests.

Inspect real compiler evidence with e.g. gcc --version, gcc -dumpmachine and
gcc -std=c17 -O2 -S -I native/projects/tinydb
native/projects/tinydb/.reference/column.c -o /tmp/column.s (one command).
Use a distinct output file and inspect the actual listing: an x86-64 build
may contain packed comparison/mask instructions; another target can use
ordinary C, and no physical performance or speed is inferred from the listing,
browser emulator or modeled four-lane schedule.

Export column.c and the full current work archive including all nine learner
modules. Restore into a separate guest and rerun checkpoints 1–9; the archive
contains your edits, not a hidden reference. Do not overwrite your live work.

After checkpoint 9 passes, continue to [ANALYTICS.md](ANALYTICS.md) for
checkpoint 10: compose the existing filter into a bounded inclusive range
and filtered aggregates using your same learner-owned column module.

Once checkpoint 11 passes, the [operator benchmark](OPERATORS.md) uses these
actual fresh and reused column actions with AUTO/PORTABLE modes and
independent full-result checks across a bounded corpus.
