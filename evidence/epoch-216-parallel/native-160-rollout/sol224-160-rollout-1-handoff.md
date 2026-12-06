# #160 coherent native lesson rollout 1 — exact corrected local handoff

**No new actual guest qualification, publication, issue closure or self-approval.** The previous three corrected pilots (10.1, 68.2, 76.1) have their separate independently measured full guest evidence at exact 40854821; that evidence cannot be promoted to this changed v3 runtime. Eight additional authored routes are prepared here, so 11 of the owner's 59 worked lessons are enrolled; 48 worked lessons and both GDB workshops remain outside this tranche.

## Exact immutable identities

- Prior actual-hosted-qualified pilot base: `408548211896ab89a79e13819046c57c9d8f8fbb` / tree `8d9a6deaf3748f656283c0cb4c9beddc3ca656d2`.
- Authored rollout **`f1da7ebde6c256abf14fc3788d6ac88428a69d95`** / tree `45a71eb16b4e573f08c857de28f8aea693d25dfb`, sole parent 40854821. Verified incremental `sol224-160-rollout-1.bundle` SHA256 `50f58341487bf0ae6bd2b8ddf20fa64ba43330de49b783dd6f279e62d16a71c8` (68,681 bytes), 21-path manifest SHA256 `b757df6d8713a026312d227cd90fc940b4ecf7ad14f66e66406ca8fb73f3ce5a`. Original immutable authored commit retained.
- Existing unmodified Browser Linux gate discovered an early-load edge: a synchronous source fetch failure could settle the shared loading promise before the assignment, preventing subsequent retries. Separate correction **`1cb55b5cc39c7a158668b65914f7005260d5d449`** / tree **`25ad438b5453ff29ecf4c32af26abafab13506b7`**, sole parent f1da7. Verified correction-only `sol224-160-rollout-1-source-retry.bundle` SHA256 **`a6f32cef0f8e303c641f3b261054e747f04ee8650ed1f4b6fe2f6d1b47582736`** (3,271 bytes); 4-path manifest SHA256 `c9a0dfc7e2669b851491c88e323b5fe472f73ead71a37732eed03e7509f1915c`. Fix schedules the source loader after shared promise assignment; actual old gate and new controlled synchronous-failure retry PASS. No prior gate waiver.
- Branch `prepared/160-native-rollout-1` at `/dev/shm/native-editor-rollout-160`. Exact corrected source-only release **`81eccc4b0962804f11511b0c68e78cb2011d3a5a424de12b6138b7fbbe785ae6`**, 251 files / 56,524,559 bytes. Receipt `sol224-160-rollout-1-source-retry-source-only-release.json` SHA256 `fed330b63a69d8108ac17f68e878c72f02f422a425c092af4917adc9055669f1`. Source-only, not an emulated guest build.

## Eight exact native lesson contracts and measurements

Actual host GCC worker and original source manifest paths/flags remained unchanged except explicit editable-file allowlist. Actual measured starter/edited pairs:

| Lesson | Intended source | Measured behavior |
| --- | --- | --- |
| 40.1 os-mapping/1 | main.c, mapping edit character X→Y | file bytes AXCD→AYCD; rejection/sync flags all 1 |
| 40.2 os-mapping/2 | main.c, view[1] X→Y | mapped AXCD→AYCD, independently read file bytes ABCD both |
| 44.1 threads/1 | main.c, Job initializer i+1→i+2 | actual four inputs/results, four joins, sum20→28 |
| 44.2 threads/2 | main.c, job input21→12 | input/result21/42→12/24 |
| 44.3 threads/3 | main.c, increment1→2 | both synchronized strategies in each run: separate1→2, whole2→4, expected2→4; no false data-race claim |
| 45.1 coordination/1 | main.c, payload21→12 | wait entered1 both, result42→24 |
| 45.2 coordination/2 | **queue.h**, WORK_CAP4→3, separately1 | actual capacity changes, 8 received / IDs1–8 FIFO / sum36 / shutdown flags1 unchanged; capacity0 genuine compile-time positive-capacity diagnostic, no run; wrong file and traversal file requests rejected |
| 45.3 coordination/3 | main.c, WORKERS2→3 | completed2→3 with same lock order; opposite-order cycle model still nonexecuted |

All 16 actual host runs exit0, empty stderr, exact recorded stdout, actual previous three host pair/compile failure/process group and bounded output regressions PASS. Actual summary function parsed real host run receipts for all 8, with unrecognized-output fallback negative control and exact terminal route/file allowlist equality. No synthetic successful guest result. C/h originals, native example manifest, and historic chapter fields unchanged. The three changed chapter collector diffs against predecessor found zero authored-source fields changed; lesson-specific in-page prompts replace terminal page-switch guidance in rendered routes while terminal/native standalone instructions remain valid for optional project workspace. Dist source bundle reproducible 1516 files / 1,855,461 bytes. No new named retained-file action: mapping fixtures unlink their temporary file and report actual read/mapping bytes; 72.2 requires separate artifact contract. No compiler choice claim for 47.1.

V3 exact source filename in route/file packet, independent terminal/guest allowlists, v3 ready handshake, header draft applied only to isolated header. 45.2 builds actual main.c + queue.c using queue.h with selected draft, other files shipped original. Shared browser draft path and exported header filename exact; optional Browser Linux source picker shows same header bytes and independent untouched main.c. Lesson source export is one source file, not project archive. Existing project/backup tools remain reachable. Existing private bounded output, process-group cleanup, cancellation/reconciliation and parent watchdog unchanged. New header controlled states verify exact header request, source retention, cancellation/retry and synchronous source loading retry.

## Exact corrected evidence and pending gate

- Corrected final source-only Chromium test PASS all eight + prior three at phone/tablet/multiple widths, intended file/value selected, ordinary keyboard traversal, exact download bytes and header/main ownership, source/terminal edit/draft sharing and verified saved offline source/draft re-entry with origin unavailable (no guest launched). Exact route inventory 11, no duplicate or unrelated enrollment.
- Shared runtime 4420 rows / 2664 controlled fields / 186 states / 25 scopes / 40 source regions PASS. **All 2601 predecessor controlled state fields byte-identical.** Existing unmodified Browser Linux gate and 8690-field Linux source audit PASS after correction; exact synchronous failure and retry added. Source bundle regenerated/checked; changed chapters' original authored field diffs zero.
- Logs `sol224-160-rollout-1-host-summary.log`, `sol224-160-rollout-1-source-retry-runtime.log`, `sol224-160-rollout-1-source-retry-linux-source-regression.log`, `sol224-160-rollout-1-source-retry-browser.log`, `sol224-160-rollout-1-source-retry-prior-browser.log`.
- Local authored full guest tests `node tests/native-rollout-guest.cjs` (all eight actual starter/edited pairs at 390/768, header1 and actual zero compiler failure/repair, independent immutable mutable guest source hash checks after lesson flows); `node tests/native-rollout-guest.cjs --offline` (fresh verified full saved guest with origin unavailable, eight real pairs). These must be run on exact full site later via distinct read-only evidence qualification, together with earlier three pilot online/offline gates on the new v3 guest. No assertion of physical phone software keyboard or AT behavior, saved mutable-work archive restoration, later retained-file/compiler-choice lessons, or live GDB. Keep all existing project, offline, navigation and backup gates.

Independent technical and curriculum review requested on exact two-commit rollout+correction through 1cb55; no remote action by this lane; do not publish or claim guest acceptance before actual independently measured evidence.

