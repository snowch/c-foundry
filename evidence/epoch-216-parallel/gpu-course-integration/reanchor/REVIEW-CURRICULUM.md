# CHANGES_REQUESTED — independent curriculum/learner UX review

Reviewed exact candidate `87c000386fcef6cd2ab00e3c81fdb7b86623e2b3`, tree `317c102a03a7726f4f85b734405431ad34f05d48`, provisional parent `97e52d92ec9eca2b9834578c38f3440304eded4c`; source-only release `1d056d34b933b93a3954dc576b1ce3c2f533997251cfc3643c1a545c9974e4a4` under `/dev/shm/gpu-course-reanchor-fixture/.build/site`. This is review of the optional workbook overlay, not the separate GPU implementation, final release, or approval of #154 in full.

## Blocking findings within scoped workbook

1. **Medium — silently omit valid fourth mask from edited filter result.** `dist/part12.html`, `gpu-filter.c` textarea: code validates `n <= 16` and allocates `unsigned masks[4]`, but prints only `masks[0..2]`. Independently edited the actual rendered source, appending IDs 100,110,120,130 and scores 0,0,0,88 (13 live rows). Strict GCC C17 actual output:

   ```text
   IDs: 30 50 60 80 90 130
   masks: 5 10 1
   count=6 sum=513 min=80 max=90 present=1
   ```

   The independently expected four live batch masks are `5 10 1 1`. Learner cannot reconcile the selected last row with the printed masks; this undermines the exact all-field oracle and the stated bound. Correct output to emit all live batches (`(n+3)/4`) or clearly document/emit all four with absent masks labelled. Keep the original nine-row expected output valid or synchronously update and explain it. Add focused 13-/16-row tests and ensure zero/no-match reasoning remains correct.

2. **Moderate — substantial subject names not discoverable in Course contents search.** `dist/course-presentation.js`, optional `part12.html` concept alias/index and result route. Fresh actual Chromium `#/course/contents`: `GPU` and `CUDA simulation` return optional track, `GPU join` returns it; `GPU grouped aggregation`, `GPU filter reduction`, `GPU transfer layout`, `heterogeneous computing`, `WebGPU`, and `WGSL` all returned zero optional-track results. Group/filter/transfer are actual substantial named chapters. Add named chapter destinations or meaningful aliases (including honest `WebGPU/WGSL` limitation wording), preserving new-tab, release-pinned root linking. Prefer subject-level results linking exact chapter anchors and ensure search does not advertise unimplemented device execution. Independent regression should exercise these named queries, exact anchor route and unchanged core counts. Do not duplicate regular progress/learning marks.

## Independently verified evidence

- Inspected exact commit/tree, candidate patch, full learner HTML/C text, JS/CSS, current catalogue/search integration and issue #154 owner requirements. Read pinned external native runner scripts for filter/group/join; they select actual learner versus explicit reference sources and no hidden reference in learner mode. No external simulator execution by this reviewer.
- Actual strict native GCC: `TMPDIR=/dev/shm/architect-gpu-review CC=gcc node tests/optional-part12.cjs` **19/19** original, edited, empty/no-match, malformed and wrong-result cases. Novel 13-row counterexample above independently compiled and executed. Clang command failed before compilation with `ENOENT` (native host executable absent); not a source failure or claim of Clang verification.
- Actual Chromium on exact source-only release: `TMPDIR=/dev/shm/architect-gpu-review node tests/optional-part12-browser.cjs` **PASS**: keyboard new-tab course route, 320/390/820/1440 both themes, exact UTF-8 edited download and tab-reload draft, all four actual edited C/Wasm builds/executions with independent outputs, generic course search, unchanged 11 parts/320 readings, verified save and new offline catalogue/track tab, exact fresh offline download, actual fresh offline filter compilation/execution, no page errors.
- Additional independent actual Chromium probe: new search counterexamples above; keyboard Restore original cancellation leaves edit unchanged, confirmation restores exact original and returns editor focus; keyboard chapter #join route lands/scrolls to visible heading. Inspected captured 320px screenshots (top and chapter); clean legible hierarchy and no clipping observed. Tested touch-enabled browser viewport, not physical device.
- Course explanations distinguish scalar C from possible CPU SIMD and actual GPU invocations, exact logical payload counts from traffic or timing, logical worker count from physical scheduling, owned snapshot identity from live storage, bounded CUDA filter/group/join from shared-counter or hash-join claims, and unavailable/empty requests from actual functional launches. Original scalar references match independent literal results; prediction, edits, group boundaries and a novel 3x3 equal-score join provide meaningful applications; capstone reuses retained actual CP16 and pinned actual optional C/CUDA sources/callers. Caveats about tab-local drafts, exact current export, external online dependencies and lack of physical evidence are prominent.

## Disposition

CHANGES_REQUESTED on the two scoped findings. Re-review exact corrected bytes, narrow regression and actual browser output/search before scoped approval. Preserve full #154 HOLD: actual canonical integrated GPU sources/current learner archive and fresh real guest acceptance, actual local editable C host + WGSL bridge/device execution, adapter/device/loss/unsupported/Android and physical-device/performance evidence, comprehensive exact-head hosted gates and final publication remain unverified. No GitHub or candidate source mutation/approval/merge by this reviewer.
