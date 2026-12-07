# NE6 — actual TinyDB staged transactions, copied owner, and snapshot workers

Preparation on exact parent b699ed46978451e6c87c44fb29e50ea258e7a06d (tree
d92b552e7a34d1e367565dc46d3e019e835084b7). Seven independent route-data
entries, no changes to the shared runtime, route registry, existing editors,
accepted sources, manifest, original F3 tests, or practice/checkpoint
contracts. Source ownership and learner scope are explicit. This is not a
runtime integration or an acceptance/deployment claim.

## Lesson contract

For all seven routes the selected file is the actual
`native/examples/<chapter-id>-<topic>/main.c` shipped on the parent. Keep
the existing reading, transfer, practice and project distinctions.
Before each starter/current run, invite the learner to predict and find the
unique edit anchor; show actual stdout, stderr, exit and source revision.
A successful exit does not imply the predicted result. Formatting functions
summarize actual complete output only, with no inferred pass status; retain
raw streams, including failure, incomplete/truncated diagnostics and
unexpected output. Do not overwrite a saved draft during a starter run.
No scripted edit is applied to learner source; learner text is path-owned.

| Route | Edit in current source | Original literal → edited literal |
|---|---|---|
| 68.1 typed-transactions/1 | INSERT42 score88→89 | old generation0 IDs30,10,50; fresh generation1 IDs30,50,42 and last_score88→89 |
| 68.3 typed-transactions/3 | initial Lin score80→79 | old generation0 sum170 sorted10,30→sum90 sorted30; fresh generation1 sum179 sorted30,42 fixed |
| 69.1 bounded-coordinator/1 | offered INSERT42 score88→89; retain caller overwrite0 | ticket1 success1 old0/170 fresh1/179→fresh1/180; caller overwrite does not change admitted copy |
| 69.2 bounded-coordinator/2 | offers5→3, before start | admitted4 full1 final_generation4→3,0,3 |
| 69.3 bounded-coordinator/3 | ticket limit2→3, keep three offers and stale check | admitted2 exhausted1 stale_rejected1 generation2→3,0,1,3 |
| 70.1 snapshot-workers/1 | hi90→100, inclusive | gen0 cut4 two_jobs1 masks5,10,1 IDs30,50,60,80,90 count5 sum425 min80 max90→masks5,11,1 IDs30,50,40,60,80,90 count6 sum525 min80 max100; same gen/cut/jobs |
| 70.2 snapshot-workers/2 | count7→8, at most nine for this fixture | rows7 cut0 two_jobs0 selected3 sum260 oracle1→rows8 cut4 two_jobs1 selected4 sum345 oracle1 |

For 68.3, the retained snapshot still contains Lin's row after the edit;
score79 excludes Lin from the old analytics and selection results at the
inclusive lower bound80. The fresh transaction deletes Lin in both cases.
`DB_SELECT_SCORE_FIRST` chooses first-predicate evaluation; returned full
copied rows are in ascending ID, not score. For 69.1 the coordinator retains
its own admitted copy, independent of the later caller overwrite. For 70.2
there is one actual `db_parallel_analytics(..., DB_COLUMN_PORTABLE)` call
(ordinary path at seven rows, two joined jobs at eight) and a separate
scalar row traversal/oracle, not two parallel API calls or a physical SIMD
test.

68.2 typed-transactions/2 is an existing native editor pilot: not a new entry
or second editor. Existing F3 checker continues to run all eight actual
worked examples, including it. No change to older inline routes or other
lesson plans.

### Exact source lists, flags, and isolation

`tests/native-ne6-cases.json` records all seven exact manifest source lists,
input, compile flags, per-file SHA-256 for every translation unit, and the
original full project file hashes (including all headers, .reference sources
and ordinary learner starter files). All include the actual headers at
`native/projects/tinydb`; paths are preserved relative to the copied tree.
Each non-main translation unit is the shipped reference wrapper, which
includes its named actual collaborator implementation:

- Transaction examples: `main.c`, then `reference_table.c`,
  `reference_query.c`, `reference_persistence.c`, `reference_pager.c`,
  `reference_index.c`, `reference_planner.c`, `reference_recovery.c`,
  `reference_app.c`, `reference_column.c`, `reference_analytics.c`,
  `reference_operators.c`, `reference_transaction.c` (13 TUs).
- Coordinator and snapshot examples: same ordered 13 plus
  `reference_coordinator.c` (14 TUs). Actual POSIX pthread create, wait,
  close, drain and join; same worker code, not a thread simulation.
- Every case: `-std=c17 -Wall -Wextra -Wpedantic -Werror -O1 -g`,
  original `-Inative/projects/tinydb`; coordinator/snapshot add
  original `-pthread`. Empty manifest stdin. No synthetic flattening,
  prebuilt answer, replacement project module or new backend.

The private worked comparison links accepted reference collaborators;
its demonstration caller is not the learner project. State this prominently
on each worked route. Continue to the actual learner checkpoint linked in
route data, retaining eleven prior learner modules and editing
`native/projects/tinydb/transaction.c` before the actual ordinary
`make project PROJECT=tinydb-transaction` (checkpoint 12), or retaining
twelve prior modules and editing `native/projects/tinydb/coordinator.c`
before `make project PROJECT=tinydb-coordinator` (checkpoint 13). Complete
both owner and snapshot practices for checkpoint 13. Never automatically
replace learner modules with references; no REFERENCE=1 as a learner
checkpoint. Preserve the full 12/13-module work archive and restore into a
fresh separate guest for an actual rerun. Host checker reference-linked
disposable edited copies are explicit test fixtures, not a learner's
checkpoint achievement.

### Host fixture qualification and limitations

Reproduce from the exact source tree with:

```sh
python3 tests/native-ne6-host.py --output /tmp/ne6-host.json
node tests/native-ne6-route-data.cjs /tmp/ne6-host.json
python3 tools/check_tinydb_f3_examples.py --compiler gcc
python3 tools/check_tinydb_f3.py --compiler gcc
```

Each fixed build uses a fresh private directory and every actual TU; each
program runs in a separate clean child directory. Actual captured raw build
and run output, explicit completeness metadata, compiler path/version,
source and project digests, and status form the receipts. Controlled
actual wrong results (one safe alternate edit per route, all exit0) are
distinct from the edited literal oracle, including the snapshot count9
case where internal scalar oracle=1 is still the wrong authored variant.
A safe invalid score101 transaction causes actual program exit1, and
an undeclared score identifier causes actual build failure with diagnostics.
Each route independently replays original source after changed runs.
The host tests assert unchanged private companions and all shipped project
files, including both learner and accepted-reference source files.
The unchanged original F3 independent checker additionally exercises
full original/edited fixtures, prior unfinished-module failures, safe
transaction/owner errors, portable column paths and ordinary project
commands in disposable fixtures. Its own accepted negative tests are
kept intact.

No arbitrary concurrency edit, weakening synchronization, race or
deadlock demonstration is required. Bounded authored variants preserve
valid owner close/drain/collect/join and snapshot lengths. Host process
groups have fixed build/run time limits; timeout is failure, never a
substitute result. No physical latency, fairness, persistence, scheduler
or speedup inference. The sequential transaction publishes only a full
in-memory candidate, not a hardware-atomic or durable write. Ticket
identity, admission reservation, generation and response delivery remain
separate. Actual Clang availability detected independently; no fallback
alias or invented compiler qualification.

## Integration gate (pending)

Central integration may use `window.nativeNE6Routes` data only after stable
shared worker/editor readiness and the original eleven genuine starter/current
online and fresh offline gates. `locate(id, sourcePath, source)` checks
a unique exact anchor in the route's actual selected file and returns
selection/line, without mutating text. It rejects a wrong sibling route,
reference TU, mutable project path, missing or ambiguous pattern. Preserve
current-path draft ownership and shared Linux source editor, keyboard
visibility/focus, download, reset and recovery. If the pattern changed,
keep the draft; do not silently choose another target.

`summarize(id, run)` is optional display formatting. It requires actual
complete stdout/stderr metadata with both truncation flags false,
timedOut=false, cancelled=false, exit0, empty stderr and entire recognized
stdout. Omitted or invalid status cannot become an exact-match success.
Integration must supply genuine receipt fields, not infer defaults from
empty output. Raw build/run streams and status remain available in all
cases. Gate actual worker truncation, nonzero program exit, compiler failure
and recovery, wrong source selection and controls, stale/cancelled/late
result isolation, untouched learner modules and actual draft digests.
The host proof is not guest, UI, checkpoint archive restore, new runtime
or physical device evidence.

Required independent exact-head review, real guest starter/current pairs,
fresh verified offline source/run, rendered touch/keyboard checks at
320/390/768/820/1440 both themes, accessible output and navigation, actual
practice and archive restore qualification, comprehensive CI and deployment
remain outstanding; don't infer any of those from host preparation.
