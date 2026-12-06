# Pages CI critical path (#104)

The required current-version checks remain the same. The previous
`test-and-package` job ran all of the package checks serially on a single
runner. Split the static, browser and guest work across independent
runners and retain the `test-and-package` name as a fail-closed aggregate.

## Measured baseline (30 November 2026)

Times below are observed seconds from GitHub Actions job metadata. The
queue interval is run creation to package job start. The first run was
later retried for a separate portability job, so its final run duration
includes a long gap between attempts and is unsuitable as a package
runtime comparison.

| Step | PR #102, run 46488271275 | main, run 46525760597 |
| --- | ---: | ---: |
| Queue interval | 3 | 3 |
| Job setup/checkout/Node/cache/npm | 16 | 15 |
| npm test | 195 | 164 |
| Chromium setup | 17 | 18 |
| npm run test:browser (includes build) | 660 | 602 |
| npm run test:hub | 25 | 22 |
| npm run test:linux | 2178 | 1802 |
| Browser evidence upload | 2 | 2 |
| Historical-release retention | skipped | 7 |
| Pages artifact upload | skipped | 23 |
| Package job wall time | 3098 | 2659 |
| Native job wall time | 192 | 257 |

[PR package job](https://github.com/snowch/c-foundry/actions/runs/46488271275/job/142205654796)
and [main package job](https://github.com/snowch/c-foundry/actions/runs/46525760597/job/142226232338)
are successful. The main log records exact warm-cache hits for npm
(7,606,814 bytes) and Linux (792,967,142 bytes); PR cache-hit details
were unavailable at inspection. The main browser step started at
22:21:56 UTC and logged a completed build at 22:22:17.824 UTC
(about 22 seconds including npm command startup). The guest step
included real cumulative recovery and a fresh offline guest, with the
archive restore logged at 22:50:46.887 and all four edited modules
passing at 22:52:38.596.

The main screenshot artifact was 22,860,058 bytes; its Pages artifact
with retained releases was 875,600,155 bytes. The build log reports
245 current-release files and 247.9 MB before the separate pinned
copy. The PR screenshot artifact was 22,858,749 bytes. Keep the
stateful guest journey intact; dividing it by lesson would repeat setup
and lose the recovery and ownership evidence. Two builds are intentional:
a warm build took about 22 seconds, and transferring a full site twice
would also incur upload/download and storage cost. Independent browser
and guest builds must compare equal by their full verified content
identity. This is a baseline-informed choice; comparable hosted
post-change durations and cold-cache performance are still required
before claiming an improvement.

## Observed split-job run (1 December 2026)

[Run 46543352233](https://github.com/snowch/c-foundry/actions/runs/46543352233)
completed successfully on the former four-module base, with the new
key missing and exact predecessor cache extraction in both shards.
Job metadata reports the following elapsed seconds (rounded to whole seconds).

| Measurement | Static | Browser | Guest | Aggregate |
| --- | ---: | ---: | ---: | ---: |
| Run creation to shard start | 4 | 3 | 4 | 2953 |
| Setup, checkout, Node, npm | 8 | 8 | 10 | 4 |
| Exact predecessor restore | — | 5 | 10 | — |
| Hash-locked extraction | — | 1 | 1 | — |
| Chromium setup | — | 20 | 20 | — |
| Build | — | 21 | 24 | — |
| Test suite | 251 | 662 | 2874 | — |
| Site verification after tests | — | 1 | 0 | — |
| Evidence upload | — | 1 | 2 | — |
| Job wall time | 263 | 724 | 2946 | 7 |

The aggregate's elapsed time from run creation includes its dependency
wait, not runner queue time. It started three seconds after the last
shard completed. The earliest shard start to aggregate finish was
2,957s (49m17s), about 141s shorter than the 3098s PR baseline but
298s longer than the 2659s main observation. Guest work dominates;
the current measurements do not establish a material speedup.
Browser evidence was 17,684,110 bytes; guest evidence was 5,173,197
bytes (22,857,307 combined). No Pages deployment artifact was produced
on this PR. Both shards restored the exact predecessor and recovered
41/41 digest-verified inputs. This was not a genuine cold-cache success
or a warm new-key measurement. The first cold attempt returned HTTP 404
on a locked upstream fetch; losing both caches could still block the
build. Follow-up: establish a durable digest-pinned source for unavailable
upstream input bytes and verify an empty-cache build without relaxing
hash validation or using generated state.

[Serial five-module #103 run](https://github.com/snowch/c-foundry/actions/runs/46537591324)
package job started 23:44:01 and completed 00:34:41 UTC (3040s).
Its static, Chromium setup, browser/build, hub, and guest steps took
189, 30, 539, 23, and 2223s respectively. This is the relevant
five-module serial baseline for the integrated split run. Compare
like workloads and actual cache state. The integrated run's comparable
post-change measurements remain pending; no speedup is claimed.

## Coverage and dependency mapping

| Previous invocation | New execution |
| --- | --- |
| npm test | static-checks, once |
| npm run build (first command of test:browser) | browser-checks and guest-checks, once each for independently verified site bytes |
| All remaining test:browser commands | browser-checks, once, directly dispatched from the checked current package script |
| npm run test:hub | browser-checks, once |
| npm run test:linux | guest-checks, once; cumulative guest recovery remains one sequence |
| native | native, same commands and timeouts |
| portable | same four OS/compiler cases |
| portable-exchange | same four cases and producer dependency |
| shared browser evidence | unique browser-checks-evidence and guest-checks-evidence artifacts, including failed test diagnostics |
| Historical-release retention before main upload | retired under the owner-approved greenfield decision |
| Configure Pages / upload tested current site | browser-checks, main only, after site verification |
| test-and-package | always-evaluated aggregate; requires all three named successful dependencies and equal verified fingerprints |
| deploy | same main-only requirement and dependencies on test-and-package, native and portable-exchange |

The command plan in `.github/scripts/pages_ci.py` expands the existing
`test:browser` script after its single build. This includes additions
from independent curriculum branches automatically; it rejects duplicates,
unknown command types and added lifecycle hooks so a future script change
cannot be silently omitted. All other npm scripts run as written and
remain the documented local commands. The script verifies every root
and pinned-copy file against the current release manifest, checks the
checkout commit and includes the service worker in the fingerprint.
A second verification after tests rejects file changes. The aggregate
fails on missing, failed, cancelled or skipped dependencies and missing
or disagreeing site fingerprints. The browser job uploads the verified
current site on main only; the separate deploy job cannot execute unless
all required dependencies succeed. No historical release is fetched or
attached. The existing required check name and downstream deployment job,
permissions and environment remain. Branch protection read returned HTTP
403; the accessible branch-rules endpoint returned an empty list.
No repository rules or settings are changed.

The Linux cache now contains only the flattened filenames of locked
manifest inputs, with an exact OS/architecture/build-recipe hash and no
restore-prefix fallback. The build independently validates each input digest before
using it. The extracted guest root, assembled cpio/lz4 images, course
site, test results and browser storage are excluded. The first split-job hosted run [46542232397](https://github.com/snowch/c-foundry/actions/runs/46542232397)
missed the new key, and both builds failed fetching a locked upstream URL
with HTTP 404. Static/native/portable jobs passed; the aggregate correctly
failed and deployment was skipped. On a new-key miss only, restore the
old exact recipe-key cache using the restore-only action, retain only
regular files matching the current lock digests in a clean directory and
discard the generated root/image state before any build. The new cache
still saves only the explicit immutable inputs. This is input acquisition
from a previously verified source, not reuse of a generated site or test
outcomes. If neither the exact predecessor cache nor upstream supplies a
locked input, the build must fail. Measure actual warm/cold behavior.

Greenfield scope inventory: `retain-for-publish.mjs` copied verified
historical releases and changed the deployment manifests after testing.
Its invocation is removed. The script and underlying retention helper
remain available for inspection; the current offline build still creates
a pinned copy for the current release. The mixed `update-browser.cjs`,
`background-handoff.cjs`, navigation/alias and other suite tests still
run unchanged. They include current-version consistency, save vetoes,
draft/progress, browser controls and offline handling; this workflow PR
does not change those authored runtime paths or shared package scripts.
Future bounded runtime simplification can replace legacy-only portions
with equivalent current-version tests when their consumers are updated.
No substantive test was retired here.

## Verification and follow-up measurements

Run `python3 .github/scripts/test_pages_ci.py` for current command
coverage, future browser addition, failed command propagation,
missing/skipped/cancelled dependencies, mismatched site identity,
incorrect assets and locked cache paths. Run normal npm scripts for
individual suite reproduction. Hosted review must verify all exact-head
dependencies and main-only deployment semantics. For comparable
post-change runs, collect each package job's queue and execution times,
cache hit/miss logs, first/second build time, test duration, evidence and
Pages artifact bytes, and end-to-end required-gate finish. The maximum
of the three independent shards should replace the former serial
package path when runner capacity permits. No post-change timing or
percentage is claimed until those runs actually finish.

## Superseded PR revision scheduling (local candidate)

The full Pages gate remains mandatory on every exact integrated PR
revision. A newly scheduled first-attempt pull-request run on the same
ref may cancel running verification, intended to stop obsolete work when
the PR is updated. The documented [github context][github-context] uses
a string-valued attempt number starting at 1 and increasing on reruns;
both the PR event and first-attempt conditions must match. This excludes
retries from requesting running-job cancellation, as well as push-to-main
and manual dispatch. GitHub [concurrency][github-concurrency] does not
compare SHA ancestry or chronological newness; even a stale/reordered
first-attempt event could cancel the current run. Separate PR merge refs
do not share the main concurrency group. GitHub can still replace pending
runs, including via a retry, under its concurrency policy. No check,
artifact identity check, or publication dependency changes; the advisory
workflow remains independent.

[github-context]: https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#github-context
[github-concurrency]: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency

Operational guard: before requesting any retry, re-read the live PR
head, current integrated base/merge identity and the run identity. Never
retry an obsolete head/base, including a failed or cancelled old run.
On a stale event or reordered cancellation, inspect the latest exact
integrated head and its gates; if required verification is incomplete,
only request an authorized run or retry for that exact current integration.
No cancelled, skipped, stale, or advisory result is merge clearance.
Do not treat this scheduling change as a latest-SHA guarantee.

Observed 4 December 2026: #144 corrected run 47421956451 was pending
with no jobs while obsolete run 47419122674 on the same ref continued
guest execution after its static derived-artifact check had failed at
20:29:56 UTC. This is wasted obsolete work, not a measured acceleration
of successful current-head coverage. Do not deliberately trigger a
redundant hosted run to test cancellation; observe a normal subsequent
PR revision, verify cancellation/skips cannot satisfy the full required
gate, and preserve main-only exact artifact publication. Local tests
check the exact workflow expression and gate mapping; hosted behavior
remains to be independently verified.


## Measured F3 native and browser job capacity correction (6 December 2026)

The original coverage table above describes the historical split. The native
job retains the exact checkout, Dockerfile/toolchain, command sequence, compiler
and sanitizer coverage, diagnostics, independent controls and required
`native` check. Native is still a mandatory deployment dependency. Its bounded
job cap is changed from **15 minutes to 25 minutes**, not as a speed improvement
or an assumption that any test passed.

Actual hosted observations: F2 PR #156 [run 47610499945, native
145958832835](https://github.com/snowch/c-foundry/actions/runs/47610499945/job/145958832835)
completed in 838 seconds; F2 main [run 47615536808, native
145974708819](https://github.com/snowch/c-foundry/actions/runs/47615536808/job/145974708819)
completed in 583 seconds. These include toolchain image creation and the full
native workload, not a physical CPU benchmark. The F3 PR #157 initial exact-head
[run 47622068855, native
145995163322](https://github.com/snowch/c-foundry/actions/runs/47622068855/job/145995163322)
was cancelled after 915 seconds (07:16:53–07:32:08 UTC). Its Docker image
completed in 61 seconds; the native command ran 07:18:01–07:32:06 UTC.
The actual unsanitized CP12/13 GCC and Clang checks passed. At 07:31:57.688
the job began the existing F2 GCC-sanitized operators checker; at
07:32:06.455 GitHub reported `The operation was canceled.` There was no
unexpected compiler, sanitizer or assertion failure in the captured prefix.
The cancellation coincides with the configured job-wide 15-minute cap;
the platform did not supply a more specific reason. Remaining native
checks were not executed, so no success is inferred.

The bounded extra ten minutes accommodates observed native workload growth and
runner variation without relying on an unchanged retry. Actual F3 full native
duration remains to be measured on the corrected integrated head.

The same initial F3 [browser job 145995163337](https://github.com/snowch/c-foundry/actions/runs/47622068855/job/145995163337)
succeeded after 2695 seconds (07:16:53–08:01:48 UTC), only five seconds below
its 45-minute job cap. All 46 actual browser/hub commands passed; their
decoded command timings sum to 2632.179 seconds, including the new F3
browser journey (92.175 seconds). Chromium installation and exact site
build took 21 and 20 seconds. F2 PR/main browser jobs took 2307 and 2587
seconds, respectively, with 45 commands; this difference is observed
workload and runner variation, not a controlled speed comparison.

The F3 PR correctly skipped the main-only Pages setup and artifact upload.
In the actual F2 main [browser job 145974708832](https://github.com/snowch/c-foundry/actions/runs/47615536808/job/145974708832),
the Pages artifact (439,369,188 bytes) upload took 14 seconds; actual F1
main upload also took 14 seconds. The five-second F3 PR margin would not
cover even that observed upload on a comparable main runner. The bounded
browser cap is therefore changed from **45 to 60 minutes**. All existing
browser/hub commands, before/after exact-checkout site identity,
diagnostic artifact, main-only tested site upload and gate dependencies
remain unchanged.

These bounded capacity corrections are not a promise that later workloads
fit, a test reduction, a retry policy, or a performance claim. The first
correction kept the static, guest, portability and exchange caps unchanged;
the following actual corrected-head evidence motivates the separate learner
capacity adjustment.

## Measured F3 cumulative learner capacity (6 December 2026)

The original F3 [learner job 145995163086](https://github.com/snowch/c-foundry/actions/runs/47622068855/job/145995163086)
actually completed in 4282 seconds (71m22s): 46 cumulative learner
invocations/389 logical translation units, followed by all thirteen
edited-source digests and actual restored contracts in a fresh offline
guest with no origin responses. The cumulative compiler/link phase
took 3136.741 seconds and assertions 3.598 seconds. The entire guest
command took 4204.460 seconds. This original run did not pass the overall
gate because the native job was cancelled.

On corrected head `ec2f291eaa364e2b867e91f49013e20b90080317`,
[run 47628160208, learner job 146014304327](https://github.com/snowch/c-foundry/actions/runs/47628160208/job/146014304327)
was cancelled at 5417 seconds (90m17s), at its 90-minute job cap.
The source, original compiler/test commands and logical workload were
unchanged from the preceding F3 head. All 46 cumulative learner invocations
completed at 09:52:51 UTC: stage 4848.320 seconds, 389 logical translation
units, 46 actual links, compiler/link time 4472.608 seconds and actual
test execution 4.622 seconds. Both GCC and Clang F3 intended starter
rejections and edited contracts completed. In the actual fresh offline
guest, upload-limit and renamed-archive negative controls, all thirteen
restored edited-source digests, and the first five restored contracts
passed, the last at 09:58:32 UTC. At 09:59:55.978 GitHub reported
`The operation was canceled.` during the next restored contract. There
was no unexpected compiler or assertion failure in that captured prefix;
the platform did not supply a more specific cancellation reason. The
remaining restored contracts, final full profile and final offline
evidence were not completed. The required aggregate failed and deploy
skipped; no success is inferred from the partial evidence.

For context, the first five actual restored contract waits totaled
167.998 seconds on the original complete F3 run and 226.052 seconds on
the interrupted corrected run. The remaining eight actual original
contract waits totaled 487.425 seconds. These are measured prior elapsed
times, not a promise or projection for the interrupted run. They show the
existing cap can expire even after normal learner execution, before the
unchanged complete restore has had capacity to finish. The required
cumulative learner job therefore changes its bounded cap from **90 to
120 minutes**. This is an extra thirty minutes of capacity for the actual
workload, not a timing improvement, a blanket timeout increase, or a
guarantee that F4/F5 workloads fit. The actual corrected full gate and
publication must still pass.

The same corrected F3 browser job succeeded after 2882 seconds (48m02s),
with all 46 original browser/hub commands and both site fingerprints,
exceeding its former 45-minute cap by 182 seconds. The corrected native
job also completed all its compiler/sanitizer checks in 823 seconds.
These observations confirm substantial runner/workload variability; no
causal acceleration claim follows from a larger cap.

Keep independent guest peer caps at 90 minutes, static at 15 minutes,
native at 25 minutes, browser at 60 minutes and all other caps unchanged.
Preserve every command, fresh link, starter/reference/edited assertion,
actual full learner archive restoration, all required contexts, the
fail-closed aggregate, exact-head gates and main-only deployment. Do not
widen the existing restored-phase object reuse, share learner state
between jobs, substitute reference objects, or cache any test outcome.


## Measured F4 cumulative learner capacity (6 December 2026)

The accepted F3 main [run 47643539030, learner
146063115117](https://github.com/snowch/c-foundry/actions/runs/47643539030/job/146063115117)
actually completed the thirteen-module learner and fresh offline restore
in 5970 seconds (99m30s) within the 120-minute cap. It carried all 46
learner invocations/389 logical translation units and 13 restored
contracts/104 logical TUs. Actual cumulative compiler/link time was
4465.396 seconds and actual test execution 4.885 seconds. The independent
POSIX shard required a same-head selective retry before the final
main publication passed; that retry did not change or repeat this
successful cumulative guest.

F4 increases the required cumulative learner workload to 56 invocations
and 537 logical TUs, independent reference to 32/298 and restored to
16/149 (fifteen edited modules plus the same-owner caller). On the initial
exact F4 PR #158 [run 47647801496, learner
146076665460](https://github.com/snowch/c-foundry/actions/runs/47647801496/job/146076665460),
the job was cancelled at 7217 seconds (120m17s), at its 120-minute cap.
The actual cumulative stage completed at 14:01:30 UTC in 6506.323
seconds: all 56 invocations and 56 links, 537 logical TUs, compiler/link
6059.796 seconds and test execution 4.994 seconds. Both GCC and Clang
CP14/15 intended starter and edited checks completed, along with the
same-owner journal checks. The actual fresh offline guest passed the
upload limit and renamed-archive negative controls, all fifteen restored
source digests and the first eight restored contracts, through the app
at 14:10:28 UTC. GitHub reported `The operation was canceled.` at
14:11:11.089 UTC during the next contract. There was no reported unexpected
compiler or assertion failure in that captured prefix. The actual
partial evidence artifact contains all fifteen exact edited archive
sources and 23 successful restored frames (15 digests plus 8 contracts);
the remaining eight contracts, final restored profile, and final offline
evidence are incomplete. The aggregate failed and PR deployment skipped.

These measured outcomes establish that the increased actual learner
workload can exceed the former 120-minute cap even when all completed
checks succeed. The required cumulative learner job therefore changes
its bounded cap from **120 to 160 minutes**. This grants forty more
minutes to the same actual workload; it does not guarantee the remaining
contracts finish in any particular time, assume a successful restore,
or establish acceleration. All commands, original/edited compiler
assertions, exact source validation, same-owner checks, private restored
scope, fresh linking and all sixteen actual restored contracts stay
mandatory. Maintain all independent peer caps, native25, browser60,
static15, exact fingerprints and aggregate/deploy dependencies.

Compiler/link time dominates the actual cumulative stage (over 93% in
this F4 sample). The existing profile records 357 repeated raw-input
candidates, not verified reusable objects. This supports evaluating a
separate carefully bounded and independently validated capacity experiment,
not enabling another cache or splitting learner recovery without proof.
Preserve the existing restored-only object-reuse boundary, strict POSIX
fallback, fresh links and actual test execution. No reference substitution,
shared learner state across roles, or cached test result is introduced.
Measure the full exact hosted gate and main publication again; the
25–45-minute acceleration goal remains unproved.
