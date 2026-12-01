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
