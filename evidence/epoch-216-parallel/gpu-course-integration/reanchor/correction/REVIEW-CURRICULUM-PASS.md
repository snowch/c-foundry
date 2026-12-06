# SCOPED PASS — independent curriculum/learner UX re-review

Exact reviewed successor `d71ac4afb6814555dbcfdcbd464d254865e5b728`, tree `617b561d44b1b3696deb6e4bbcda79a7408584b9`, sole parent `87c000386fcef6cd2ab00e3c81fdb7b86623e2b3`. Release fixture `276470015b9a6ffdc3d2828dcbdf4b0719b0d0fa251716a7a3e129d160490cab`, exact source-only site `/dev/shm/gpu-course-correction-final-fixture/.build/site`. This is a local, scope-specific curriculum re-review, not full #154 approval or merge permission.

## Resolution of prior findings

1. **Fourth batch output resolved.** Independently inspected the exact diff: bounded filter emits `(n+3)/4` live masks after checking `n<=16`; no-match live batches remain explicit. Visible lesson explains calculation and includes a predict-first 13-row fixture with exact ID, mask, aggregate and presence answer. Original 9-row output remains unchanged. Actual strict GCC reran `tests/optional-part12.cjs`: 23 cases pass; deliberately compiled old fixed-three print mutation exits successfully but fails the independent exact 13-row result oracle. Additional reviewer-written independent row oracle with different nonordered IDs/scores, on actual built textarea bytes, compiled and executed strict GCC:

   ```text
   13 rows bounds 9..17:
   IDs: 99 2 28 81 70
   masks: 6 8 4 1
   count=5 sum=70 min=9 max=17 present=1
   16 rows bounds 0..9:
   IDs: 11 201 70 14 56
   masks: 0 4 8 13
   count=5 sum=19 min=0 max=9 present=1
   16 rows bounds 100..100:
   IDs: 7
   masks: 0 1 0 0
   count=1 sum=100 min=100 max=100 present=1
   16 rows bounds 2..2:
   IDs:
   masks: 0 0 0 0
   count=0 sum=0 min=0 max=0 present=0
   9 rows bounds 80..90:
   IDs: 30 50 60 80 90
   masks: 5 10 1
   count=5 sum=425 min=80 max=90 present=1
   ```

   All exact outputs match independently calculated ID order, live masks, extrema, presence and count/sum. Actual offline browser C/Wasm additionally built the exact learner-edited original 13-row draft, output `IDs: 30 50 60 80 90 130 / masks: 5 10 1 1 / count=6 sum=513 min=80 max=90 present=1`.

2. **Subject discoverability resolved.** Exact search index now includes six optional named subjects, not counted as core readings. Actual Chromium reran all seven prior affected queries: "heterogeneous computing" → #execution, "GPU transfer layout" → #transfer, "GPU filter reduction" → #filter, "GPU grouped aggregation" → #group, "GPU join" → #join, "WebGPU" and "WGSL" → #evidence. Each result is a distinct new-tab link to the root document with exact `gpu-release` query and chapter hash; navigation removes only the one-use query then lands in viewport on the correct meaningful chapter heading. Keyboard and touch used. WebGPU/WGSL result explicitly states "not verified"; destination maintains actual external CPU-hosted CUDA functional simulation and no local GPU capability claim. Repeated each search/anchor in actual fresh offline catalogue after verified save. No change to actual core counts/marks.

## Independently rerun real browser and preservation checks

Actual Chromium `TMPDIR=/dev/shm/architect-gpu-rereview node tests/optional-part12-browser.cjs` exit0 (no GPU/guest test):

```text
PASS actual root document navigate, light/dark 320/390/820/1440
PASS current exact UTF-8 download and tab reload draft
PASS actual exported edited vector compiled and executed in real C/Wasm workspace
PASS all four actual downloaded edited C workbooks imported, locally compiled and independently checked
PASS actual seven optional subject queries, exact release-pinned chapter anchors, keyboard/touch new tabs and unsupported WebGPU/WGSL label
PASS concept search and unchanged 11 core parts/320 readings
PASS verified saved course fixture: fresh offline subject searches, exact chapter anchor links and edited 13-row source export
PASS fresh offline workspace actual edited 13-row C filter build/run including fourth live batch after verified course save
PASS no page script errors
```

Independently inspected exact correction diff: 8 modified paths only; net 11 optional overlay paths versus 97e52d92. README and ordinary archive restored/preserved with exact Git blobs `d02b24444f8092cd8c1e3b57af8abcfb6bdd0405` and `d67b96f66c1077873ed927f3032bf96ceb6b423d`. No changes to native project, ordinary source chooser, actual C runner/guest or existing required workflow. Materialized actual current canonical files independently using Git archive, then ran exact builder `python3 tools/build_browser_linux.py --check` and exact existing `python3 tests/browser-linux-bundle.py`:

```text
PASS browser Linux bundle: 1515 files, 1852817 bytes, reproducible and source-only
PASS example runner accepts all current curriculum part choices, including Part 11
PASS exact browser bundle provenance, safe archive paths, all twenty-nine process/concurrency sources, GDB starters/references, projects and editable C source parity
```

No new blocking curriculum/UX finding within this corrected provisional workbook. Existing tests still validate distinct C reference sources, real workbook exports, separate actual learner-project instructions and honest simulation vs physical execution, as reviewed previously. Tab-local drafts still explicitly instruct downloading copies before closing; actual reload verified, not long-term multi-tab archive integration. Native host Clang not installed in prior review. No claim actual physical device, CUDA simulator, WebGPU or fresh real Browser Linux guest execution here.

## Assessment of separate proposed optional source export

Read `GPU-SOURCE-REANCHOR-ASSESSMENT.md`. The proposed isolated deterministic optional source package is educationally viable and preferable to partially inserting C/CUDA artifacts into the ordinary i586 guest archive. It must be handled as a separately reviewed package; not yet implemented or independently runtime-qualified. Conditions:

- One canonical additive source set preserving all exact C/CUDA starters, references separately, complete headers, supplied independent callers, helper/recipe/workflow inputs and instructions. The 54 historic additive source paths and actual common-input identity evidence support scoped feasibility, not current whole project qualification; keep prior run evidence anchored to its exact old heads until fresh exact current simulation evidence.
- Teach source-only download (not GPU engine or GPU support), how to check manifest/hash and optional offline readiness, and scratch extraction with exact complete relative files/modes including .cu and scripts. No unconditional multi-gigabyte simulator installation/download or guest/device claim. If separate preparation is required, make its offline status truthful rather than equating saved core course with saved optional source.
- Preserve learner's independently solved CP16 source and archive, check exact predecessor digests, add only absent optional files to an explicitly separate backed-up project copy. On collisions, require the learner to compare/choose rather than silently replace edits. References remain explicit optional modes, never copied pre-solved predecessor into learner project; original starter rejection/reference success and edited learner success must actually use preserved cumulative learner sources. Include safe extraction and collision controls.
- Provide actual named learner source import/export/navigation and run instructions with clear native Linux vs Browser Linux vs browser C/Wasm vs functional simulator boundaries, then reproduce fresh saved-offline download/restoration and exact independent native/hosted reference/edited/wrong-result evidence on the actual reanchored inputs. Retain all prior CP16 tests, ordinary archive and source index and current gate. Do not relabel historical CUDA functional evidence as WebGPU, physical performance or current exact integrated success.

Disposition **SCOPED PASS** for corrected workbook d71ac4 only; both prior numbered findings resolved. No remote mutation, source correction or merge by reviewer. Full #154 remains HOLD: actual source package and final canonical current integration, real learner archive/guest restoration, exact full hosted gates/current release; missing editable C host/WGSL bridge, actual adapter/device/loss/unsupported/Android qualification and physical-device measurements. No new unsupported acceptance claim.
