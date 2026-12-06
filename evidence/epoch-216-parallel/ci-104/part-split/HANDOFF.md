# #104 — Part-oriented CI verification pilot (local, optional; HOLD)

**Recommendation: split independent verification work, not the course release.** Keep a single deterministic site per checkout, and split the independent source/browser work into four evidence-producing lanes. This improves which failures learners/developers see first; it is not presently the way to shorten the required 110–120-minute end-to-end gate. The real cumulative learner job remains the critical path. No required workflow, branch, deployment, PR, issue, test, course source or remote ref has changed. No approval or full hosted qualification is claimed.

## Exact scope

- Actual main: `cda543055b36840c1630209bb026e9f912623132`, tree `4f363c7f7638aa261f6a720cbe11b42e52d1a96e` (F5 #159).
- Open #161 exact head: `9095d0c7a5cff7e365479313c2eca10c1cfb7bff`, tree `2b5256bb2efa02e93d0340c79a95f7a17378f05c`, sole parent actual main, confirmed by read-only GitHub pull/commit/tree APIs. The head adds one shared contents test. The package bytes were reconstructed from the independently reviewed exact tree payload; resulting Git blob `5341e669d472c47654956864434b0f6b8b39608c` matches remote tree. Both exact trees share the original required workflow and Pages helper blobs, and course structure.
- The direct head pilot is not the hosted PR synthetic merge checkout. GitHub's required CI still decides acceptance on its actual checkout/ref. A reviewed later pilot manifest must explicitly enumerate a different commit/tree; no wildcard, stale head, or automatic substitution.
- 11 core course parts, 78 chapters, 312 readings. `manifest.json` records the actual complete chapter IDs, scope, explicit ordered argv vectors, exact package/helper/workflow SHA-256s, and required gate inventory. Each lane's selected commands retain relative package order. `test:hub` remains atomic (four nested commands) and no child is repeated separately.

| Pilot lane | Scope | Exact main source | Exact main browser* | #161 browser* |
|---|---|---:|---:|---:|
| foundations | Part 1/2 standalone real authored/source/browser checks, within Parts 1–4 | 2 | 2 | 2 |
| tinydb-content | Parts 5–6 and 11 browser presentations and exact source ledger checks, **not** real cumulative guest | 11 | 11 | 11 |
| systems-performance | Parts 7–10 portable C, advanced C, OS, SIMD and performance | 1 | 10 | 10 |
| shared-companion | whole-course, shared runtime/interface, navigation, architecture companion, source integrity and cross-part journeys | 62 | 25 | 26 |
| **Union** | All relevant original package commands exactly once | **76** | **48** | **49** |

*Browser counts exclude the initial full build, include the atomic four-command hub wrapper. Whole-course auditors and native algorithms/data structures continue to cover Parts 3/4; no artificial per-part runner or missing test is manufactured. Actual optional update/handoff fixture releases are still produced by their original tests; those deliberately different versions are not the real release artifact.

Existing independent eight real-guest jobs already partition upload/isolation, SIMD, performance + restored-object control, OS, architecture/manual, help, learner TinyDB and reference TinyDB. The accepted earlier split OS shard moved 71–74% of the older performance stage into a genuine independent guest, not duplicated here. The required learner path is `c tinydb-learner`: real bootstrap, all cumulative 16 checkpoints (including journal-owner), real archive export, fresh offline guest restore, all restored contracts and fresh links, with the original strict source checks. Do not exchange guest disks or prebuilt project/reference/test-result caches. Required cross-cutting static CI and derived negative controls remain, as do native Docker's 95 commands (its own setup and dependency-bearing sequence), the four portable producers/consumers, the stable ten-dependency package gate requiring nine identical site fingerprints, and deployment depending on gate/native/exchange. `retained-scope.json` enumerates these exact commands/dependencies; it is not a new gate.

## Actual timings, not projected speedup

F5 accepted PR #159 run 47682539720 was green. Actual main run 47695056053 had a learner failure on attempts 1 and 2. #161 run 47700116892 attempt 1 failed the independent reference job; the learner succeeded; a reference-only retry was still in progress in the captured snapshot. No timing result here certifies a failed or pending gate. Runner durations below are actual dated GitHub job step durations, queue excluded. All attempt-1 queues are taken from correct attempt-specific API, not the mixed retry endpoint (which changes created_at even for inherited completed jobs). For details, all measured job timings/queues/IDs and historical command timestamps are in `timings.json`.

| Job (runner minutes:seconds) | Accepted F5 PR, a1 | Actual F5 main, a1 | Exact #161 PR, a1 |
|---|---:|---:|---:|
| learner + offline restore | **118:30** | **84:36 fail** | **109:14** |
| browser | 53:07 | 54:41 | 54:48 |
| independent references | 53:56 | 53:44 | 67:52 fail |
| POSIX/OS | 49:18 | 34:37 | 48:22 |
| native | 15:34 | 21:18 | 21:42 |
| architecture/manual | 18:48 | 18:00 | 21:45 |
| performance | 20:13 | 15:42 | 13:52 |
| SIMD | 17:37 | 23:20 | 19:07 |
| help | 11:08 | 17:58 | 10:47 |
| static | 7:46 | 9:48 | 8:05 |
| upload | 2:55 | 3:04 | 2:31 |
| **Observed first-attempt wall to gate** | **118:46** | **84:53 fail** | **112:03 fail** |

Actual main attempt 2 had a fresh learner job of 118:31 (check command 7050s, all step overhead 61s), plus gate; wall 118:49. For #161 the learner had 157s queue delay; thus wall is not a sum of runners. Total successful F5 first-attempt runner time was 22,369s (372:49), mostly parallel. At F5 the learner's timed test command alone was 7,050s; the browser command block was 3,127s. Main latest learner failure was also 7,050s timed command. Do not treat gate failures/timeouts as speed gains.

**Per-command historical baseline:** exact corrected #150 run 47582753987 raw browser log contains 43 timed commands, same older tests. The actual sum is about 35m36s; mapped to the proposed lanes:

| Lane | Observed old browser command seconds | Missing modern measurements |
|---|---:|---|
| foundations | 281.163 | none at command level (source checks separately unmeasured) |
| tinydb-content | 39.541 | analytics, operators, F3, F4, F5 browser checks |
| systems-performance | 752.931 | none at command level |
| shared-companion | 1062.237 | #161 contents owner browser test |

These are old #150 command timings, **not** current F5 lane performance, nor a current CI wall estimate. F5 actual browser step runs ~52–53min and #161 ~54min. The direct current blob job-log download redirected to a signed storage host that returned Forbidden; current fine-grain command timing is unavailable here. Current source command-level timings are also unavailable (npm static wrapper only). A 4-lane pilot must gather actual per-command/queue, install, unpack, fingerprint and combined wall separately before claiming speed-up. Never extrapolate missing F5/161 tests from old sample.

**Duplicated setup costs:** nine site-bearing jobs built in 17–24s each on accepted F5 warm exact locked-input cache; sum 197s, Chromium install 191s, total elapsed non-check overhead 549s. Replacing eight full builds saves only ~175s gross runner-time before transfer, <1% of total runner-minutes. Main a1 sum builds 198s; #161 a1 192s. The old #150 exact browser build logged 259 assets and 249.1MB release assets, duplicated under `releases/<identity>/`; approximately 498MB uncompressed transferable site. The locked input cache then was ~243MB. A common full-site artifact requires upload once and download/unpack/hash for each lane; most guest images are compressed already. The extra serial build dependency may start the learner later. A warm-cache full build may be cheaper than transfer; no assumed net gain. Independent runners still need their own npm dependencies and Chromium (~191s combined for 9 existing jobs), not repeated Linux guest compilation just for this four-lane pilot. The value is avoiding unnecessary duplication **inside the pilot**; the current required workflow continues its original builds until a measured adoption decision. Do not add four advisory lanes to every normal CI run and call that a runner saving.

## Runnable local candidate

`part_pilot.py` is a small standalone launcher; `manifest.json` is fixed to these two exact identities. It builds exactly once on a fresh disposable Linux checkout, seals the actual existing `pages_ci.site_identity` fingerprint (all root/release asset bytes and worker), packs the regular files into deterministic tar, and emits the SHA-256 of a build receipt. The receipt binds commit, tree, exact manifest, artifact, release and fresh execution nonce. Independent workers must receive that digest from a trusted *current producer output*, not derive authority from their downloaded receipt. No cross-run or same-head result reuse. Source checking verifies every tracked file's Git blob and mode, exact index/tree, no unexpected source or ignored extras under copied `dist`, and exact package/helper/workflow fingerprints. Each lane extracts into absent `.build/site`, checks exact artifact and site before commands, runs all commands fresh and stops on failure, verifies source and site again, then creates a success receipt. Optional fixture-site environment overrides are cleared, preserving original defaults. Individual tests intentionally create their own test fixture sites where required. The advisory reporter requires every exact lane once, exact ordered successful command rows and common receipt identity. It is not trusted-host attestation; a hosted pilot must also require actual Windows/Linux/etc job results where applicable, trusted producer outputs, and fresh runners. Do not make this reporter a required branch/deploy context.

Run only after independent review, in a disposable environment with sufficient disk and full source (the actual local workspace has ~13MB root free; no heavy build here). Use 5 fresh checkouts (builder + four workers), all exact same reviewed commit, Node24 and Python, install npm dependencies in each, Playwright Chromium for each worker. Builder only receives the existing validated immutable locked input cache (not generated state). Output paths and pilot files belong **outside** source checkout. This example is a local setup recipe, not executed here:

```sh
P=/absolute/path/to/ci-104-part-split-pilot
C=cda543055b36840c1630209bb026e9f912623132
O=/absolute/path/to/fresh-run-evidence
# Builder setup: exact clean checkout, npm ci, existing validated immutable inputs.
python3 "$P/part_pilot.py" plan --repo /checkout/builder --commit "$C"
python3 "$P/part_pilot.py" build --repo /checkout/builder --commit "$C" \
  --artifact "$O/site.tar" --receipt "$O/build.json"
# D is the emitted build_receipt_sha256 from this exact producer execution.
# Independent workers: exact clean source, npm ci, Playwright chromium install.
# In each of four separate worker jobs, set L to its assigned lane:
# foundations | tinydb-content | systems-performance | shared-companion
python3 "$P/part_pilot.py" run --repo "/checkout/$L" --commit "$C" \
  --lane "$L" --artifact "$O/site.tar" --receipt "$O/build.json" \
  --expected-build-receipt "$D" --output "$O/$L.json"
python3 "$P/part_pilot.py" report --repo /checkout/builder --commit "$C" \
  --receipt "$O/build.json" --expected-build-receipt "$D" \
  "$O/foundations.json" "$O/tinydb-content.json" \
  "$O/systems-performance.json" "$O/shared-companion.json"
```

The example deliberately uses separate clean checkouts; do not run lanes in one dirty tree, consume prior-run success receipts, transfer whole guest/test-results state, skip failing commands, or modify the actual required workflow. Retrying a failing lane is only an advisory diagnostic concept: start a fresh isolated worker, use the same fresh exact producer receipt only within that one pilot execution, write a new distinct evidence path; a later workflow execution gets a new producer receipt and re-runs everything. Formal same-head retry rules remain unchanged.

## Next meaningful performance work: checkpoints, not literal course-part builds

A real cumulative TinyDB journey spans Parts 5/6/11 (not independent by part). CP1–6 (table/query/persistence/pager/index/planner), CP7–11 (recovery/app/column/analytics/operators), CP12–16 (transaction/coordinator/versions/journal/service plus journal-owner) are useful diagnostic boundary names **only**. A later separate optional checkpoint pilot should:

1. Run CP1–6 via the original real bootstrap/starter failures/actual learner edits, export a real work archive + exact per-module source hashes, compiler/profile/oracle receipts, release ID, run/role and checkpoint frontier.
2. Start CP7–11 in a fresh guest from that exact same-run CP1–6 exported work using documented actual archive upload and restore, verify every predecessor source digest and actual fresh prerequisite contract(s), then do actual CP7–11 edits, export exact new frontier. No injecting completed reference source instead of actual predecessor work; no copying built objects or prior test answers. Explicitly include original compiler coverage/source markers.
3. Start CP12–16 correspondingly from the genuine CP11 archive, restore and verify predecessors before real new edits; preserve journal-owner extension and distinct service conditions; export actual frontier.
4. Test final archive in actual fresh offline guest with real zero-origin-response probes and original upload-size/name negatives, exact restored learner source hashes, all sixteen edited module contracts and same-owner extension, original private restored object reuse/fresh links if applicable. Keep the actual current **full unbroken journey** as distinct mandatory qualification and merge/deploy gate.

These predecessor-dependent stages are serial for generating the real edits, so merely naming them shards does **not** shorten the full first-attempt wall; they can improve diagnostic failure location and controlled suffix retries when original full gate stays mandatory. Parallelizing safe independent reference checkpoints could shrink a reference-only retry tail (as seen #161): CP1–8 versus CP9–16+journal-owner, each disposable guest real boot and GCC/Clang references with identical callbacks and fresh links. Exact role/label/ordered coverage and project profile expectations must be derived from full module prefix (not truncated module-array inputs). Preserve CP9 indirect reference path digest, CP10/11 indirect adapters, coordinator/journal/service path checks. Do not perform this refactor without measured per-checkpoint timing, exact profile/marker and negative tests, independent review and same-run complete qualification.

For actual critical path reduction prioritize the distinct #104 measured learner/reuse work and robust frame waits, not reinterpretation of the capstone. A future accepted parallel plan must preserve full cumulative acceptance and get measured end-to-end wall improvement; optional feedback improvement isn't proof of faster required deployment.

## Verification and limits

- Exact Git object and read-only remote tree proof: main 1964 files, #161 1965; every manifest command path and four hub children exists in its exact tree. Raw package/helper fixtures are exact matching Git blobs, not generated variants.
- `TMPDIR=/dev/shm python3 test_part_pilot.py`: 33 passing controlled tests (log `tests.log`) against genuine package plans/helper and tiny synthetic Git/site/receipt fixtures. Negative controls include omitted/repeated/new command, missing flags, lifecycle hooks, guest-role alteration, index/source/link mutation, ignored dist content, wrong commit/tree, wrong/tampered artifact/release/worker, traversal/duplicate tar entries, missing/duplicate/failing lane/command, same-head previous execution, source-root override suppression, build exactly once and no success receipt after site mutation. Fixture paths exercise build/restore dispatch with a mocked tiny build/check, not actual full browser/guest execution.
- No full checkout/materialized 167MB tracked tree or ~500MB site, no heavy guest execution, no full hosted pilot on this disk-limited environment. Read-only object-based source inspection and old actual timing logs are separate from synthetic unit controls. No trial speedup or local full gate qualification claimed. Before any integration: independent reviewer should inspect this exact launcher/manifest and run clean disposable full pilot, compare original required whole suite + output bytes, verify all real lane assertions and exact union, measure cold/warm upload/download/fingerprint overhead and queue/runner/learner wall, require current exact source and all original formal gates.
