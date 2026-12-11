# Independent POSIX guest capacity (#104)

Prepared on the F1/capacity preview `ec7d1d6b89e79c04279fd15f5419d91d834858a7`
(which includes corrected #150 `b703622b50dd3f213fd20d1bf18e0dbd39104df9`).
This is a scheduling-only candidate, not hosted acceptance or an authorization
to merge. The existing [TinyDB reference split](tinydb-reference-shard.md)
remains intact; this change addresses the separately observed performance
shard bottleneck without changing a learner contract.

## Exact ownership

Both required peer jobs execute `node tests/self-hosted-linux.cjs c <mode>`
in separate runners, with separate fresh browser contexts and actual guests.
Both repeat the full original source-transfer/Clang/GDB/input-library
bootstrap; no prebuilt guest, learner edits, project object, passing results,
browser state or generated evidence is shared. Only the existing locked-input
cache is eligible for reuse. The three performance/advanced C tools, isolated
restored-object pilot, and all five OS tools use independent temporary
workspaces; learner CLI/Run Only checks copy into disposable directories,
rather than depend on a prior command's compilation or source modification.

The old single `c performance` invocation executed the four groups below
interleaved by compiler, then the independent restored-object pilot.
Exact old-to-new substantive command manifest (all commands are prefixed
`python3 -u tools/`; CC is **each of gcc and clang**, except the pilot):

| Prior command in performance job | Required job now | Framed wait cap |
|---|---|---:|
| `check_performance.py --guest --compiler CC` (D1) | guest-performance-checks | 420s |
| `check_performance_d2.py --guest --compiler CC` (D2) | guest-performance-checks | 420s |
| `check_advanced_c.py --guest --compiler CC` (E1) | guest-performance-checks | 420s |
| `check_project_object_reuse.py` (once, isolated GCC controls) | guest-performance-checks | 420s |
| `check_os_processes.py --compiler CC` (E2.1) | guest-os-checks | 180s |
| `check_os_fd_io.py --compiler CC` (E2.2) | guest-os-checks | 240s |
| `check_os_mapping.py --compiler CC` (E2.3; actual Run Only/learner CLI acceptance and rejection) | guest-os-checks | 240s |
| `check_os_e24.py --compiler CC --phase core` | guest-os-checks | 420s |
| `check_os_e24.py --compiler CC --phase run-only-readiness` | guest-os-checks | 420s |
| `check_os_e24.py --compiler CC --phase run-only-ipc` | guest-os-checks | 420s |
| `check_os_e24.py --compiler CC --phase learner-cli-readiness` | guest-os-checks | 420s |
| `check_os_e24.py --compiler CC --phase learner-cli-ipc` | guest-os-checks | 420s |
| `check_os_loopback.py --compiler CC --phase core` (E3) | guest-os-checks | 420s |
| `check_os_loopback.py --compiler CC --phase run-only` | guest-os-checks | 420s |
| `check_os_loopback.py --compiler CC --phase learner-cli` | guest-os-checks | 420s |

Thus 29 old substantive framed commands = seven performance/advanced C/pilot
plus 22 POSIX commands. The helper preserves the exact original labels,
compiler fields, individual timeouts, command order within the OS compiler
loop, randomized framing, exit-code checks and all original marker assertions.
E2.4/E3 core, actual learner CLI and Run Only remain independently framed,
including the wrong-result and source preservation controls. The D2 actual
POSIX threaded range check remains within D2, not mislabeled as an E2 shard.

The default local `node tests/self-hosted-linux.cjs c` and prior full
architecture diagnostic `c architecture` still run all their substantive
checks. They now run the independent performance stage (including pilot)
before the OS stage, rather than interleave the two groups. The unchanged
`npm run test:linux` is the authoritative complete local command list.
Except for the deliberately repeated real bootstrap, hosted stages execute
once in the partitioned matrix: SIMD, performance, OS, machine/manual,
TinyDB learner/archive, TinyDB reference, upload and help. No changes to
package scripts, TinyDB roles or source, native/compiler/platform suites,
required check success conditions, deployment, concurrency or timeouts.

Each job still builds the exact checkout and compares verified site identity
before/after substantive execution. OS emits `test-results/os-guest.json`,
`test-results/c-os-journey.json` and its independent
`guest-os-checks-evidence` workflow artifact. Performance retains
`performance-guest.json`, `c-performance-journey.json` and its artifact
name. The existing 90-minute job cap remains on both peers. The aggregate
`test-and-package` requires ten exact successful dependencies and nine
identical site fingerprints; missing, skipped, cancelled, failed, unexpected
or mismatched dependencies cannot pass. There are twenty expected successful
PR contexts (ten package jobs, aggregate, native, four portable and four
exchange); deploy skips on PR and retains the exact browser-tested artifact
and existing main dependencies. No branch protection edits or new permission.

Advisory quick feedback is unchanged in scope: every already-mapped shared
helper selects all six self-hosted modes including OS and both TinyDB roles.
Changes to the new scheduler/runner/OS helper/checkers, unknown paths and
shared source/workflow files still conservatively require the full workflow;
no advisory result is merge or deployment clearance.

## Observed prior-run baseline (seconds, not post-change measurement)

These three completed **old** performance jobs execute the same 29 framed
commands. The older #150 PR had independent failures, but its performance
shard completed successfully. The corrected exact #150 PR succeeded as a
whole. All three restored the exact locked Linux input cache key; these are
warm-input observations, not cold builds. Stage timing is from actual
`Guest journey stage` and `CI command timing` log lines and sums of the
22 OS and 7 performance/pilot `TinyDB <label>: exit=0 elapsed=... ms`
lines in each job, independently decoded from downloaded run logs.

| Old run / performance job | Run result | Start delay from run creation | Job runtime | Exact build step | Bootstrap | D1/D2/E1/pilot sum | OS sum | Whole old performance stage | Whole command |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [#149 main 47569489171 / 145828792392](https://github.com/snowch/c-foundry/actions/runs/47569489171/job/145828792392) | success | 3s | 2377s | 16s | 39.959 | 602.698 | 1683.778 | 2286.546 | 2326.889 |
| [#150 old PR 47570746044 / 145832743933](https://github.com/snowch/c-foundry/actions/runs/47570746044/job/145832743933) | overall failure, performance success | 4s | 2884s | 18s | 52.299 | 776.807 | 1962.106 | 2738.989 | 2791.626 |
| [#150 corrected PR 47582753987 / 145870779129](https://github.com/snowch/c-foundry/actions/runs/47582753987/job/145870779129) | success | 3s | 3879s | 24s | 75.588 | 1067.679 | 2664.035 | 3731.836 | 3807.947 |

The OS work accounted for 74%, 72% and 71% of the old performance-stage
elapsed times, respectively (small differences from stage wall reflect
framing/evidence overhead). On the latest exact #150, the old performance job
took 64m39s and was the full PR critical path. This observation motivates
independent scheduling rather than removal or shortening. It is **not**
a measured improvement: the OS peer may still be long, TinyDB/other jobs
may become limiting, and runner saturation, added setup and warm/cold
variance may offset savings. Measure comparable exact-head full hosted runs
after integration: both jobs' real bootstrap/commands, setup/cache, queue
delay, longest shard, full wall/aggregate, all runner minutes and artifact
sizes. Do not claim the 25–45 minute goal until evidence supports it.

## Local verification and boundaries

- Static exact package/runner/workflow mapping validates both compiler loops,
  all seven performance commands, all 22 OS commands and the preserved
  substantive-stage union. Mutation controls reject swapped, missing,
  duplicate or conditionally disabled OS dispatch, missing aggregate needs,
  wrong evidence artifact identity and a missing or GCC-only runner call.
- Stage-selection fixtures exercise every real journey plan, local full
  and architecture plans, with incomplete/failed/out-of-order rejection.
  The actual two runner stage callbacks execute against the real selector
  and a recording guest transport in every mode; exact ordered dispatch
  labels and evidence paths are asserted without a guest boot.
- Actual native host GCC and Clang checker stdout validates all eleven OS
  commands per compiler, preserving the original E2.4/E3 full-vs-phased
  evidence checks and actual wrong-result/learner CLI controls. Callback
  fixtures—not guest execution—verify the same labels, waits and metadata,
  report path, missing/duplicate/wrong markers and fail-closed ordering.
- Existing site fingerprint, command failure propagation, stale advisory
  Git fixtures, exact TinyDB role/profile tests and workflow aggregation
  controls remain mandatory. No heavy guest build or new hosted run was
  started on this preview. The whole local browser/guest matrix, independent
  review and exact integrated hosted success remain pending.

## December 2026: one OS job per compiler

`guest-os-checks` ran all 11 POSIX/loopback commands with GCC, then the same 11 with Clang, in one guest. Over the observed main and PR runs it took 40–55 minutes, second only to learner-continuity. On main run 47963291933 the GCC half took about 19 minutes and the Clang half about 20. On run 48816546757 they took 26 and 27.

It is now two required peer jobs:

| Job | Command | Commands run |
|---|---|---|
| `guest-os-gcc-checks` | `node tests/self-hosted-linux.cjs c os-gcc` | the 11 `os_*_gcc` frames |
| `guest-os-clang-checks` | `node tests/self-hosted-linux.cjs c os-clang` | the 11 `os_*_clang` frames |

Each job repeats the bootstrap in its own fresh guest, as every other shard already does. Labels, commands, per-frame waits, marker assertions and evidence files are unchanged. The OS compiler loop selects exactly one compiler for `os-gcc`/`os-clang` and both for the local `os`, `architecture` and `all` modes. `test-and-package` requires both jobs, with identical site bytes. Policy tests reject:
- a missing or swapped job;
- a job that runs the wrong compiler or both compilers;
- a disabled test step;
- a shared evidence name.

The `self-hosted-linux.cjs` edit keeps its line count, because the learner runners extract fixed line ranges from it. Its helper hash pins are updated in the learner and reference plans.

Expected effect: about 20–27 minutes per OS job, plus about 2 minutes of repeated setup. This takes the OS journeys off the critical path. It does not by itself shorten the whole run, because learner-continuity (46–58 minutes) is still the longest job.
