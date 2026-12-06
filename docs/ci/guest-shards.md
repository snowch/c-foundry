# Guest CI critical-path split — #104, first bounded phase

The full local `npm run test:linux` command and its default sequential
`node tests/self-hosted-linux.cjs c` journey remain unchanged. Hosted
CI runs four independent jobs instead of serially executing three
commands in one 90-minute job. This first package changes scheduling
and stage selection only; no object cache, selective merge gate,
passing-result cache, or legacy retirement is implemented.

## Exact coverage manifest

| Prior command / actual stage | Hosted required job | Independence and evidence |
| --- | --- | --- |
| `node tests/linux-upload-guest.cjs` | `guest-upload-checks` | Whole existing focused upload/isolation suite, independent disposable guest. |
| `self-hosted-linux.cjs c` source-transfer/compiler bootstrap | Both `guest-architecture-checks` and `guest-checks` | Intentionally repeated actual bootstrap in each independent guest (not substituted by a synthetic outcome). |
| Existing architecture compiler checkers, TLB, TSan capability; subsequent floating-point, GDB and manual checks | `guest-architecture-checks` | `c architecture`; one guest and all unchanged actual commands/assertions. |
| Every sequential TinyDB starter/reference/edited download, actual archive export, fresh offline guest upload/restore and all restored contracts | `guest-checks` | `c tinydb`; one cumulative learner journey, followed by a fresh guest with the exact exported archive. No preseeded shortcut. |
| `node tests/help-practice-browser.cjs` | `guest-help-checks` | Whole existing independent help/manual journey. |

`pages_ci.py` fails closed if the local `test:linux` command list
changes, is reordered, omitted, duplicated, or has a lifecycle hook.
Each shard builds an exact checkout separately from the existing
immutable, digest-validated cache and verifies the site before/after
tests. The stable `test-and-package` gate requires exactly all six
package jobs (static, browser, four guests), every result successful,
and identical verified site identities across browser + four guests.
Missing/unexpected, failed/cancelled/skipped jobs and absent or
mismatched output are rejected. Native, portable/exchange, deployment
and required check name `guest-checks` remain unchanged. Actual branch
protection REST access returned HTTP 403; no protection edits were made.
Main deployment still uses the exact browser-tested artifact gated
by the aggregate and existing native/portable dependencies.

The stage plan rejects unknown modes, missing/out-of-order/duplicated
stages, and failed callbacks; it emits per-stage wall durations and
unique per-journey JSON evidence. Actual substantive commands and
assertions in the previous runner are unchanged. The default all-mode
sequence remains bootstrap, architecture, TinyDB, debugger/manual,
archive; the hosted plans are its union with the documented duplicated
bootstrap. Every core assertion runs in one selected stage.
`test_pages_ci.py` checks the actual workflow dependency names/commands,
site verification on every shard, plan completeness, negative controls,
runner syntax and failure propagation.

## Baseline and measurement

Comparable seven-module successful [#119 run
46826903964](https://github.com/snowch/c-foundry/actions/runs/46826903964):
first shard start 06:43:43 UTC (4s queue); static 4m27s; browser 15m15s;
guest 65m28s (job 143274111242); aggregate 12s, completed 07:49:26.
Guest command starts 06:44:49, upload completes 06:45:50, bootstrap
06:46:39, architecture/TSan 06:58:56, checkpoints 1–7 07:28:44,
debugger/manual 07:29:48, fresh offline archive contracts 07:36:27,
help ends 07:49:01. Approximate intervals: upload 1m01s, bootstrap
49s, architecture 12m17s, TinyDB 29m48s, debugger/manual 1m04s,
archive 6m39s, help 12m34s. These are observed timestamps, not
guaranteed performance. Earlier seven-module #116 guest command
82m53s illustrates variance.

Eight-module [#118 run
46829256048](https://github.com/snowch/c-foundry/actions/runs/46829256048)
queued 07:01:22 and guest started 07:53:16 (51m54s queue). Actual
checkpoint 8 finished 09:05:51, all eight fresh offline restored
contracts passed 09:17:21. Job cancelled at 09:23:29 during independent
help; elapsed 90m16s, not a successful merge gate. No C assertion failure
was observed. A longer timeout is not the remedy.

After this change, compare equivalent seven-module full CI with the
#119 baseline: queue, independent setup/build/cache, per-stage durations,
longest shard, aggregate wall time, total runner minutes and artifact
size. Do not compare the old incomplete eight-module run as if it were
a successful same-workload baseline. Expect reduced critical path but
more setup and a repeated bootstrap; actual hosted measurement required.
No claim of a 25–45 minute result yet. On the eight-module integrated
checkout repeat full measurement and retain the cumulative journey.

## Remaining #104 work

Profile actual repeated compiler invocations in eligible checkpoint
groups; keyed object reuse is allowed only after proving equivalent
compiler/flags/source variant identity and actual result/negative
controls. Do not cache passing outcomes or shorten the cumulative
learner archive journey. #118 owns its active eight-module runner and
project changes; this scheduling-only patch must reconcile its exact
head with no authored collision before integration. The missing pinned
Alpine inputs/cold build, historical-only release retention audit,
and later conservative intermediate quick-feedback path remain
separate unaccepted work. No merge/branch protection relaxation.

## Second architecture partition (local candidate, hosted verification pending)

On the current nine-module workload, the 4 December 2026 clean full
PR runs 47415740984 (#141) and 47415728170 (#139 on the prior
base) took 58m10s and 73m59s wall-clock, respectively, including
queue. Their architecture guest command took 3027s and 3878s.
Decoded logs show the following stage durations (seconds, rounded):

| Stage | #141 | #139 |
|---|---:|---:|
| Actual bootstrap | 55 | 61 |
| SIMD foundations and applications | 962 | 1154 |
| Performance, advanced C, POSIX, restored-object control | 1061 | 1527 |
| Machine architecture/TSan | 887 | 1066 |
| Floating-point/GDB/manual | 61 | 70 |
| Separate cumulative TinyDB and archive command | 2647 | 3363 |

The stages already have checked entry/completion boundaries. The
SIMD and performance/OS checker scripts compile independent scratch
inputs, not artifacts left by another stage. The machine checker and
manual/debugger sequence stays together. Every mode starts a fresh
browser context, new guest, transfers edited source and executes the real
compiler bootstrap; no host prebuild, passing result, learner work or
reference executable is shared. The cumulative TinyDB sequence keeps its
actual edited/downloaded source, archive, network denial, fresh guest and
restored contracts exactly as before.

| Prior hosted architecture command/stage | Required shard now | Mode |
|---|---|---|
| Bootstrap | Four self-hosted jobs | Repeated real bootstrap |
| simd-foundations | guest-simd-checks | c simd |
| performance (all included OS/native-control stages) | guest-performance-checks | c performance |
| architecture and manual | guest-architecture-checks | c machine |
| tinydb and archive (unchanged) | guest-checks | c tinydb |
| upload/isolation (unchanged) | guest-upload-checks | original command |
| help/manual practice (unchanged) | guest-help-checks | original command |

The original local full mode and former diagnostic `c architecture`
command remain available. No substantive runner code, package script,
compiler command, assertion or timeout changes. Each added job stores
uniquely named evidence and verifies exact site bytes as all other site
jobs do. The stable aggregate now requires success from all eight exact
package job names and matching site fingerprints from seven site jobs;
native, portable/exchange and main deployment dependencies do not change.
The advisory classifier includes all four self-hosted modes for shared
helpers imported even when a mode's substantive stage does not call
them; unknown changes still require full coverage.

The mapping suite verifies actual workflow/gate dependencies, retained
command manifest, exact complete stage coverage (non-bootstrap exactly
once), fresh mode failure/missing controls, conservative advisory
mapping, and rejection of cancelled, skipped, missing or mismatched site
jobs. Local mapping fixtures are not a live guest/hosted acceptance
claim. Required exact-head hosted run and independent review still
needed. Splitting adds two runner setups and real bootstraps; the
dependent cumulative TinyDB command alone already took roughly 44–56
minutes in these two samples, so this may only remove the architecture
critical path rather than achieve the 25–45-minute aim. Measure actual
queue/runtime, independent setup and raw job-minutes versus equivalent
work, not theoretical savings or billing. No protection/gate relaxation.

## Subsequent staged POSIX partition

See [independent POSIX guest capacity](os-guest-shard.md) for the complete
new OS/performance command mapping and actual 5–6 December prior timing
evidence on unchanged coverage. It builds on the separate TinyDB reference
capacity candidate, not on the historical job counts above.
