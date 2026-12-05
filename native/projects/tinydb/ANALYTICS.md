# TinyDB checkpoint 10 — composed column analytics

Complete checkpoints 1–9 in your own tree first. Read
[column.h](column.h) and [COLUMN.md](COLUMN.md), then the two Part 11
columnar chapters. This typed action uses the same DbApp.table; SQL remains
INSERT and SELECT by ID. There is no new table or storage backend.

## Predict before editing

With IDs 30, 10, 50, 20, 40, 60, 70, 80, 90 and scores
90, 20, 90, 0, 100, 80, 79, 85, 80, find range [80,90] inclusive.
Write down the lower masks for >=80, upper-exclusion masks for >=91,
intersection masks, indices, IDs, count, sum, min and max. Do not sort:
ordering comes from the table storage order.

Compare after prediction: lower masks 5,11,1; above masks 0,1,0;
intersection 5,10,1. Indices 0,2,5,7,8; IDs 30,50,60,80,90.
Count 5, sum 425, min 80, max 90. Change ID 10 to score 88 in the
actual table; an earlier snapshot still returns the old five rows.
Fresh action yields masks 7,10,1; IDs 30,10,50,60,80,90; count 6,
sum 513, min 80, max 90.

Try [100,100], [0,100] and a range selecting no scores. Above 100 cannot
occur: skip the upper filter when hi is 100 instead of passing 101.
An empty result has has_rows=false and zero min/max/sum by this typed
contract, not SQL NULL. A row whose score is zero is not an empty result.

## Implement

1. Read analytics.h and independent analytics-tests.c. Keep column.h and
   all nine prior learner modules. Edit analytics.c, not the test adapter.
2. Validate pointers, range and mode. Call db_column_filter on the actual
   copied snapshot for >=lo; if hi<100 call again for >=hi+1. Propagate either
   failure. The column filter validates the snapshot, including count,
   positive unique IDs and score domain.
3. Intersect each lower mask with the complement of the excluded mask.
   The lower mask limits valid lanes; iterate only active lanes, reconstruct
   storage position base+lane, copy ID and index and accumulate unsigned
   sum (at most 16*100). Initialize min/max on first selected row; record
   has_rows. Publish the complete candidate only on success.
4. Implement db_app_analytics by constructing a fresh owned snapshot from
   app->table each time. A retained snapshot is an intentional old copy.
   No stale pointer or cached column is allowed.

Run:

```sh
make project PROJECT=tinydb-analytics
make project PROJECT=tinydb-analytics REFERENCE=1
make project PROJECT=tinydb-analytics CC=clang
python3 tools/check_tinydb_analytics.py --compiler gcc
```

The student command builds the actual selected ten modules (the test-only
column observer compiles the chosen column.c once and forwards calls).
The separate reference command requires the existing compiled x86-64 SSE2
path when supported. The ordinary learner command also accepts the
portable-only implementation. The observer records real calls and modes,
and injects failures independently at either call; earlier checkpoints
still test the modules' own contracts. The row oracle walks DbTable.rows
directly with two scalar inequalities, never using the column functions.
The caller compares ordered indices and IDs, every valid mask and exact
aggregates, and sweeps all 5151 valid bound pairs in both modes, plus all
row counts 0..16. Invalid/failed inputs preserve the exact pre-existing
output bytes. The standalone checker runs isolated edited source and
wrong-result controls, never writes your actual learner files.

## Explain work without a hardware claim

For N=9 and five selected rows, the composition makes two threshold calls
(18 logical score comparisons), followed by one mask intersection per
batch (3), nine live-lane checks and five selected-row reductions. Each
filter also validates the snapshot and gathers its own output, so those
counts do not include all work. A row oracle examines nine rows; because
the predicates may short-circuit, count comparisons separately from row
visits. Snapshot copies N IDs and N scores; on a compiler with 4-byte int
this is 72 logical payload bytes, not a count of bus transactions. It does
not include names, validation, padding or copies of intermediate results.

The guarded filter may use packed compares for complete groups; the
scalar alternative and tail remain valid. No merged analytics ISA label
is exposed. The bound of 16 rows is far too small for a cache or bandwidth
speedup conclusion; no timing is claimed for emulator or native output.
For later real measurement, separate setup and lookup, verify equal
outputs, record compiler/target/flags and workload, repeat trials and
report intervals/variation and limitations.

## Export your work

Export analytics.c and the current full archive containing all ten edited
modules. Restore in a separate fresh guest. Rerun all ten project contracts
without selecting references, verifying your actual edits first. Keep the
backup until you've confirmed recovery.

After checkpoint 10 passes, continue to [OPERATORS.md](OPERATORS.md).
Keep all ten modules; checkpoint 11 composes real ID and score actions
and joins selected row copies without expanding the SQL grammar.

Its [controlled native benchmark](OPERATORS.md) also validates this range
contract against direct rows on the exact nine-row fixture and all extents.
