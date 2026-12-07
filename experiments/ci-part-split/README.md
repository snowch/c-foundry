# Optional exact F5 part-split CI experiment — #104

This is a **branch-only, read-only evidence experiment**, not a required status check, PR, deployment, course change, or claim of faster CI. Its one target checkout is the real F5 main commit `cda543055b36840c1630209bb026e9f912623132`, tree `4f363c7f7638aa261f6a720cbe11b42e52d1a96e`. Required `.github/workflows/pages.yml`, advisory feedback workflow, package scripts, source, existing check/gate names, and all deployment semantics remain byte-identical.

## Purpose and measurement

The actual accepted F5 (#159) PR run 47682539720 took 118m46 wall: cumulative real learner + fresh offline restore 118m30 of runner time, browser 53m07, reference 53m56, POSIX/OS 49m18, native 15m34. The nine site-bearing jobs spent 197s total on warm builds, 191s installing Chromium, 549s all non-check overhead; total completed runner time was 22,369s. Actual main and #161 later runs had failed or pending checks and are not speed-up evidence. Existing guest peers already separate SIMD, OS, architecture, references, performance, help and upload. Thus a part-oriented verification pilot can improve independent diagnostics, but this is not assumed to shorten the 110–120m actual gate. A common artifact may cost more than repeated warm site builds; old #150 published 249.1 MB release assets duplicated under `releases/<id>/`, about 498 MB uncompressed full site. Measure actual costs in this experiment, do not extrapolate.

### Pilot lanes

| Lane | Scope | Source argv count | Browser argv count |
|---|---|---:|---:|
| foundations | Parts 1/2 independent checks; Parts 3/4 still covered by whole-course auditors/native | 2 | 2 |
| tinydb-content | Parts 5–6/11 source ledgers and browser presentations; **not** the cumulative learner guest | 11 | 11 |
| systems-performance | Parts 7–10 portable C, advanced C, OS, SIMD and performance | 1 | 10 |
| shared-companion | whole-course/source integrity, shared/runtime/architecture companion and cross-part controls | 62 | 25 |
| Total | exact original package command union | 76 | 48 |

`manifest.json` pins all command argv with their flags/order, actual source/package/Pages helper/workflow SHA-256 and exact chapter inventory. The browser count excludes the initial build and includes the untouched four-child hub suite as one atomic npm command. Optional local site override hooks are removed so the original tests use their actual defaults. Authored tests for update/handoff and publication intentionally create their own fixture releases; those remain unchanged. The pilot does not alter or omit any formal required role. In particular the full real learner journey across CP1–16 (including same-owner extension), actual archived learner-owned work, fresh offline guest restoration and all restored contracts stay mandatory under the existing required workflow; no project/restoration/reference outcomes are transferred. Native's 95 commands, portability producer/consumer exchange, static CI/derived controls, all real guest jobs, package gate (ten dependencies, nine equal site fingerprints) and Pages deployment are unchanged.

## Workflow structure

The new `.github/workflows/ci-part-split-experiment.yml` triggers **only** on a push to `experiment/216-ci-part-split` (or a permitted manual dispatch); all jobs guard the exact repository and branch. Permissions are contents/actions read only. No PR, workflow-run hook, deploy step, branch protection mutation, secrets export, or cached passing results. The branch-only launcher is sparse-checked-out at the triggering SHA and verifies its own plan/launcher/timing-parser SHA-256 pins. All actual source checkouts are separate and exactly the pinned F5 commit, not the launcher commit or a synthetic PR merge. Credentials are not persisted.

1. Builder installs exact npm dependencies, may **restore only** the existing immutable Linux input cache (the original root-relative paths preserve cache version; copied checkout nesting does not change the input key), relocates restored files into exact source, validates each lock digest and discards generated state, then runs the actual `npm run build` once. The existing exact `pages_ci.site_identity` verifies every root/release asset byte, commit and worker. The launcher packs every regular file into deterministic tar, fingerprints again, verifies all tracked source bytes/index/modes, and emits a fresh build receipt containing exact commit/tree/plan, site/tar SHA-256 and random execution nonce. One uploaded artifact contains the tar plus receipt; artifact name includes run ID and attempt. No cache saving. Upload compression level 0 measures transport honestly.
2. Four independent ubuntu workers start after builder succeeds; each gets exact source, its own npm dependencies and Chromium, and downloads the same current-attempt artifact. They trust the **producer job output** receipt SHA-256 (not merely a downloaded self-declaration), verify exact package/workflow/helper and all tracked bytes, tar hash, safe regular-file extraction into absent `.build/site`, release/root files and worker, then run every exact lane command fresh. On failure stop, preserve raw output including elapsed failing command; never create a success receipt. On success verify source and all site bytes again, create exact lane receipt with matching fresh execution identity. Raw logs/screenshots/receipts are independent evidence artifacts, never reusable test inputs.
3. Union runs even on dependency failure; checks both dependency statuses, exact expected four lane artifact directories, exact current run/attempt/producer metadata and receipt SHA, every exact successful lane command once, and common site/tar/commit/tree/plan/nonce. Any missing/failed/skipped lane, extra directory, wrong digest/reference/receipt or altered site fails. No full-site download in union. This is advisory result validation, not authority to merge/deploy.

Logs and receipts are retained for seven days; the bulky site artifact expires after one day. Retry **all** jobs for a new attempt if authorized, with fresh build receipt/nonce and attempt-specific artifact names; a failed-job-only rerun is not supported by this experiment and should fail closed on missing current-attempt site/evidence. Do not retry an obsolete head or carry old successful outcomes. The first expected trigger is creation of the independently reviewed branch; do not merge this launcher to main.

## Evidence collection

Actual builder raw log contains full real build output, build seconds, initial site verification, tar packing, final source/site/tar verification and tar bytes. Actual lane logs include restore+verify seconds, raw command stdout/stderr and status+elapsed time (including first failure), final source/site verification, screenshots and test logs. The union reads **attempt-specific** GitHub job records, not a mixed prior-attempt result: `jobs.json` and `timings.json` contain each runner/queue/step duration, including artifact upload/download, dependency install, Chromium and verification. Actual cache exact/prefix hit and primary/matched key are in builder evidence. The exact uploaded site's API metadata (`site-artifact.json`) records transport size. Union is still running when its snapshot is taken, so `final_wall_seconds` is null until a later exact read-only post-run jobs snapshot:

```sh
gh api 'repos/snowch/c-foundry/actions/runs/RUN_ID/attempts/ATTEMPT/jobs?per_page=100' > jobs-final.json
python3 experiments/ci-part-split/timing_report.py \
  --jobs jobs-final.json --run RUN_ID --attempt ATTEMPT --output timings-final.json
```

Compare queue versus runner wall, builder+upload+download, artifact size, each actual command, and full lane union to same-head required workflow observations. Do not add runner times to claim wall seconds; the four lane jobs run concurrently. If artifact transfer outweighs the 17–24s warm full-build cost or queues dominate, say so and do not adopt shared-site transfer. A genuinely useful later checkpoint pilot must restore real same-run CP6/CP11 learner work and preserve all actual fresh predecessor contracts/source digests; the original uninterrupted exact journey and fresh offline restoration remain distinct required qualification. No shortcut or prebuilt reference/test cache is authorized by this branch.

## Review/acceptance boundary

This launcher is independently reviewable; branch creation and hosted run are a separate authorized publisher step. No full local build was performed under constrained disk; local checks used exact F5 package/Pages helper bytes and tiny controlled source/site fixture, plus workflow syntax and union-failure controls. Hosted result must show real commands on exact site and actual coverage before considering adoption. A successful pilot does **not** replace any formal current merge/deploy gate or speed-up claim.
