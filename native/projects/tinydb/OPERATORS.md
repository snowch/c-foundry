# TinyDB checkpoint 11 — typed selection and score equijoins

Complete checkpoints 1–10 in your own project tree. Read [ANALYTICS.md](ANALYTICS.md),
[PLANNER.md](PLANNER.md), [APP.md](APP.md), and the Part 11
richer-query, typed-selection and typed-joins readings. Keep the existing
SQL INSERT and SELECT-by-ID grammar. The new typed C actions select and join
actual initialized DbApp tables; no SQL parser extension, separate engine,
concurrency or hidden persistent index is introduced.

## Predict the same actual rows in either order

Reuse checkpoint-10 IDs, scores and storage order; assign the illustrated names below to test full copied fields:

| ID | Name | Score |
|---:|---|---:|
|30|Ada|90|
|10|Lin|20|
|50|Eve|90|
|20|Bo|0|
|40|Mia|100|
|60|Kai|80|
|70|Jan|79|
|80|Ali|85|
|90|Rae|80|

Predict full rows for inclusive ID [20,80] and score [80,90]. Then
predict the first predicate candidates separately and which order AUTO chooses.

Compare after prediction: sorted IDs 30,50,60,80, with scores 90,90,80,85
and names Ada,Eve,Kai,Ali. ID-first leaves 7 candidates, score-first 5.
For n=9 the positive inclusive ID width 61 gives estimate min(9,61)=9;
score width 11 over 101 possible values gives ceil(9*11/101)=1.
AUTO chooses score-first; actual first candidates 5, so the uniform
estimate is not an observation. A point ID [30,30] and all scores selects
ID-first; both full domains tie and choose ID-first. The result is
identical regardless of first predicate.

## Implement the typed selection

1. Read operators.h and independent operators-tests.c. Implement
   operators.c in the same directory as your ten completed modules. Reject
   invalid ID/score bounds, all invalid modes (even unused modes), null
   arguments and oversized counts before publication.
2. Widen positive ID bounds before subtraction; do not subtract arbitrary
   signed keys. Compute both bounded candidate estimates. The tie rule is
   part of the API, not an empirical cost-model claim.
3. ID-first calls actual db_app_range with the requested existing planner
   mode. It repacks, builds an index and plans each invocation. Filter its
   copied rows by the inclusive score interval, keeping ascending ID
   order. Retain actual ID plan method, proxies and counts in result.
4. Score-first calls db_app_analytics, with requested column mode, on the
   same unchanged app. Check each returned live index and ID, copy the
   full corresponding DbRow including name, and filter by ID. Sort the
   resulting full copies by ID. No retained raw pointer or stale row index.
   There is no ID-plan result on this path.
5. Propagate the exact failed range phase/status or analytics status as
   appropriate. Detect inconsistent collaborator output separately. Build
   a complete separate candidate; only publish on success. A malformed
   input does not become a successful empty result.

Update ID 30 to name "Ada edit", score 88, and ID 50's name only to
"Eve edit"; a previous owned result retains the old fields. The fresh
query returns the new fields with unchanged membership and count.
No concurrent mutation during these calls.

## Join matching scores, not IDs

The right app stores IDs/scores 7/90, 2/80, 9/90, 4/70, 6/85.
Use the earlier left conjunction and an unrestricted right selection.
Write down each (left ID, right ID, score) pair before implementing.

Expected canonical pairs: (30,7,90), (30,9,90), (50,7,90), (50,9,90),
(60,2,80), (80,6,85). Four matches come from the two-by-two equal-score
run. IDs are unique within each table; scores need not be. Repeated scores
do not collapse pairs into one. If both sides select all 16 rows and every
score matches, reserve 16*16=256 owned pairs. Empty is successful zero
pairs. No pointer to temporary selected rows escapes.

1. Call your typed selection for each side; propagate the side and exact
   failure status before publishing any output.
2. Nested join compares each selected left score with every selected
   right score. ID-sorted input gives canonical pair order naturally.
3. Merge join sorts owned selected row copies by (score,ID). Comparing run
   heads lets you skip runs with unequal scores; when equal, enumerate the
   full Cartesian product of both complete equal-score runs. Sorting uses
   relational comparisons rather than subtracting signed IDs. Finally
   sort all output pairs by (left ID,right ID), the same API order.
4. Count nested pair comparisons separately from row-sort comparisons,
   merge run-head comparisons and final pair-sort comparisons. Count
   emitted pairs. These counters deliberately omit some work (including
   run membership checks and existing selection preparation). Do not
   compare unlike counts as equal cost.

For the six-pair fixture the actual reference reports 20 nested pair
comparisons, 4 merge run-head comparisons, 10 row-sort comparisons and
12 pair-sort comparisons. Changing the left ID 30 score to 88 reduces
matches to four pairs. The sorted-run algorithm has more stages even
when its run-head count is lower.

## Build a bounded hash join without confusing collisions with matches

The same typed selection returns the right rows as owned copies. Build
four bucket heads and at most sixteen next-index links (one per selected
right row); use DB_CAPACITY as the absent-index marker. Place each score
in bucket score modulo 4 and prepend its valid index. Scores 80, 84, 88
and 100 all map to bucket 0; equal hash/bucket does not imply equal score.
Probe the chain for each selected left row and compare the **actual score**
before emitting each matching pair. Every right row is represented once;
do not overwrite earlier equal or colliding rows. The copied right rows
remain valid throughout the action. Reorder emitted pairs canonically.

For left IDs/scores 30/80, 10/84, 40/80, 20/100 and right
7/84, 2/80, 9/88, 4/81, 6/100, both sides unrestricted, predict exact
pairs. Four left rows share a bucket with four right rows: 16 candidate
score comparisons, 5 right build rows, but only (10,7,84), (20,6,100),
(30,2,80), (40,2,80) match. A left score of 80 and right score 88
collide with no match. Full same-score 16x16 still emits 256 pairs.
Report hash build rows, candidate comparisons, and
(DB_JOIN_BUCKETS+DB_CAPACITY)*sizeof(size_t) bytes for the two local
index arrays, not total join memory. Pair-sort comparisons are separately
counted. Collisions can make hash probes as numerous as nested comparisons;
no average-case assumption or guaranteed speed claim is made.

## Check your own source

```sh
make project PROJECT=tinydb-operators
make project PROJECT=tinydb-operators CC=clang
make project PROJECT=tinydb-operators REFERENCE=1
python3 tools/check_tinydb_operators.py --compiler gcc
```

The ordinary command builds the actual eleven selected learner modules;
the separate reference command never overwrites them. Buildable unfinished
operators.c is expected to fail before the selection TODOs are complete.
The test-only adapters forward to the actual selected app.c and analytics.c
and record actual bounds and modes. Independent expected rows come directly
from original table rows; independent expected pairs use direct predicates
and nested row comparisons, no operator calls. The caller compares full
ordered row fields, all pair identities, selection and join counters, actual
collaborator status, all row counts 0..16, endpoints, repeated scores,
invalid input and complete output preservation. The standalone checker
works on isolated edited source copies and rejects deliberately incorrect
but defined-result mutants. Do not edit the tests to hide a failed check.
Add a separate transfer fixture after the learner command succeeds.

## Optional native measurement

On a supported native GCC or Clang host (not a physical claim from the
Browser Linux guest), run after all contracts pass:

```sh
python3 tools/bench_tinydb_operators.py --compiler gcc
python3 tools/bench_tinydb_operators.py --compiler gcc --reference
# Only on an actual native host, opt in to process CPU time:
python3 tools/bench_tinydb_operators.py --compiler gcc --measure
```

The benchmark compiles your actual selected modules, or the explicit
reference; it uses 4, 8 and 16 rows per side with fixed descending IDs,
score [25,75], equal or skewed score distributions. It verifies every
row field and ordered join pair against direct source rows before timing.
Three trials rotate nested, merge and hash method order, 1000 repetitions per action.
Default execution is count-only, including each result check. Opt-in
measurement includes the direct verification/consumption observer cost
for every result; do not attribute the whole interval to the operator alone.
It prints native compiler/target/flags, sizeof(DbRow), clock ticks,
first-candidate count and named logical counts. Fixture setup is separately
timed. Estimate and forced ID/score action times include their own
validation, copying, planning, packing or analytics. Full join times
include both typed selections, preparation, sorting and emission.
Two selections are a separate sample; do not subtract separate timing
samples to invent join-only time. Preparation and join counters are
separate logical units. C clock() reports process CPU time, not a hardware
event or wall time; print repeat variation, not a single winner.
Tiny 16-row capacity and possibly zero clock ticks cannot support a
cache, bandwidth, scalability or guaranteed performance claim.
Do not silently raise DB_CAPACITY for the teaching format.

### Apply the performance evidence to your own columns

Revisit [COLUMN.md](COLUMN.md) (checkpoint 9) and
[ANALYTICS.md](ANALYTICS.md) (checkpoint 10). The same benchmark now checks
fresh copy-inclusive db_app_column against reused owned db_column_filter,
both AUTO and PORTABLE, only after the actual selected eleven modules build.
It checks the canonical nine-row fixture at threshold 80 (masks 5,11,1;
IDs 30,50,40,60,80,90; sum 525), plus the inclusive range [80,90] (masks
5,10,1; count 5, sum 425, min 80, max 90). Empty, every extent 0–16,
no-match, all-match, equality and partial-tail cases are checked separately
against direct original row predicates, including all selected IDs, storage
indices and live masks. The negative controls retain the count while changing
an ID/index/tail mask, or corrupt the sum/min; those must fail.

The working-set corpus contains 1, 16 or 256 independent real DbApp objects
and their owned snapshots, each with nine rows, equal score multisets,
different IDs and rotated insertion order. No table capacity is changed.
Every method runs 256 threshold-80 actions, with four balanced method
rotations and alternating forward/reverse corpus order. Predict the score
payload for each batch: 256 × 9 × sizeof(int32_t) = 9216 octets on ordinary
8-bit-byte hosts. Fresh actions additionally request copies of IDs and scores;
owned actions reuse prepared storage. The actual sizeof objects, allocation,
row object bytes and copied payload are reported separately from preparation
and optional CPU-time samples. Neither these proxy counts nor observed
times establish physical bandwidth or that data fits in a particular cache.
AUTO may truthfully be scalar in the learner implementation; the explicit
reference has a separately checked baseline path where compiled. A lower
sample is not necessarily faster in the next run; use all samples and range.

Later [COORDINATOR.md](COORDINATOR.md) (checkpoint 13) applies exact
independent analytics to a copied immutable owner snapshot with joined
workers. After the actual additional transaction and coordinator contracts
pass, add --parallel to the same benchmark. It compares whole serial and
parallel snapshot actions, including thread creation/join, full result
checking and observer cost. Use the native POSIX monotonic wall-clock
samples only with --measure; these are distinct from the earlier process
CPU-time samples, not interchangeable. At count 3 the parallel API uses
its serial fallback; at count 9 it reports actual two-job work. No speed
promise and no capacity changes.

## Export and restore

Export operators.c separately and the current complete eleven-module work
archive. Restore into a separate guest matching this course version,
verify your actual edited files and rerun all eleven project commands
without REFERENCE. Carry individual edited modules into a newer untouched
starter only with explicit confirmation; never unpack an original archive
over live edits. Keep the old backup until recovery succeeds.

After checkpoint 11 passes, proceed to [TRANSACTION.md](TRANSACTION.md)
for the portable staged transaction and owned snapshot milestone.
