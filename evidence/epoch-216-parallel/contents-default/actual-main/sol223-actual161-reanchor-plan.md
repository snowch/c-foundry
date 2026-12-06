# Guarded post-#161 actual-base reanchor — read-only feasibility

Status: PLAN/HOLD. No ref, commit, branch, source or remote mutation occurred; no actual chain has been generated. #161 candidate remote head 9095d0c7, reviewed tree 2b5256bb2efa02e93d0340c79a95f7a17378f05c, actual parent F5 cda543055b36840c1630209bb026e9f912623132. Require fresh independent merged PR proof plus actual main SHA/tree/sole-parent proof before any generation. Do not treat candidate head/locally equivalent commit 2120cb99266cb89647c14f610cdebe87c26d5cf8 as actual squash. Authoritative exact five-file payload & blob manifest: epoch216-course-contents-default-actual-main/changed-files.json. Contrasted with local downstream-only 02ec1b5032c7665ff32fab352d1f46d13ad091b7 (tree 3724cc74cabddc8bfc64bba44ffd9efa981d0920): use as final UX oracle, never add its commit on top of a chain already inheriting actual #161.

## Exact source/test propagations

- Dist course-presentation.js: verified read-only git merge-file --stdout of actual F5→#161 delta onto seven old stages and both forks. No conflicts, final corrected file is byte-identical to 02ec. Keep all G concept index/ranking/limits/clear, delayed retrieval, Wasm and RISC-V concept/companion source; canonical fresh Part1/Chapter1, explicit all-parts query state, preserved q/history, focus and no auto-lesson. Actual source changes are orthogonal to G search additions.
- Owner browser test tests/course-contents-default-browser.cjs full blob c45fefc973b188434301dd125b762a74a30efbdf exactly identical in actual and 02ec. Carry intact, no added test or duplicate invocation. Works with pre/post-G search because it does not require new Clear control; actual #161 and 02ec prior exact owner/browser logs pass.
- package.json: insert the exact command once immediately after node tests/course-hubs-browser.cjs and before node tests/setup-browser.cjs in each stage. Every old other command/script/key/order stays exact; no cherry-picking long npm line. Build-inclusive command counts F5 48→49, P2A/B 49→50, downstream final56→57, #160 current58→59, GPU56→57. Authoritative pages_ci command-plan dynamic, all native25/browser60/learner160/peer90 gates and distinct qualified GCC+Clang command guards unchanged.
- tests/shared-navigation-browser.cjs: actual #161 new search clear steps use search.fill('') because no clear button before G. On G4AB source introducing real Clear, exactly those two newly added steps become the explicit Clear clicks as in 02ec. Older legacy fill remains unchanged, no separate/parallel search UI. Actual and 02ec files otherwise exact equal.
- tests/course-hubs-browser.cjs: old 15-count oracle is already stale from P2A onward (verified actual dist/course.js, not inferred). Actual F5 #161 retains 15. At P2A introduce explicit independent count20 and ordered ID oracle: lanes/1–2, compiler/1–3, memory/1–2, reductions/1–2, layout/1–2, selection/1–4, dispatch/1–5 (all simd-* IDs). At #151 append simd-dispatch/6, /7, /8 and count23, keep exact 13 performance and 54 Advanced TinyDB counts. #152 authored sixth RISC-V companion and offline count6 retained. Final all five UX file bytes should equal 02ec's; except any versioned baseline-only changes elsewhere. #160 b699ed and GPU d71 both actually retain 11 core parts /78 chapters/320 readings/23 SIMD; optional GPU is not a twelfth core part. Both have stale 15 presently and receive corrected hubs from new base.

## Existing 20 linear stages, preserve original sequence

Old exact local P2A 073be93af5 then P2B 22233d1a17, downstream 18 in sol222-downstream-actual159.git. Stage overlap (P=package, U=presentation, H=hubs, S=shared nav); no overlapping owner test edits in any old stage. A=actual archive advancement, regenerate only marked stages, carry the predecessor at all others (notably intentionally unregenerated #152 authored intermediate).

| Old stage | Semantic overlap/required change | A |
| --- | --- | --- |
| 073be93af5 P2A | P; H count20 ID oracle; current base compiler metadata | yes |
| 22233d1a17 P2B | new P2A baseline identity | yes |
| 79ec19db24 G1/G2 | P | yes |
| 65ebceb09c G4AB | P+U+S exact Clear control transition | yes |
| aee96f59d1 | preserve deferred dialog focus | no |
| 6d9502499e G4C | U | yes |
| 6f61a93e4a | P integrated learner required command | no |
| 6ab250f4e8 | preserve input selection/history | no |
| c3aada0c43 | preserve actual code disclosure | no |
| 9a6513d84a | preserve native prediction baseline | no |
| 9a9797c257 | preserve merge regression | no |
| 08424680e8 G complete | preserve prerequisite links | no |
| e166a8a62f prefetch | exact new G baseline | yes |
| f65488e35e P0 fallback | P | yes |
| 90a3e9165c | preserve runtime outcomes | no |
| 76d54684fd P0 final | preserve command copy audit | yes |
| 3493f3e057 #151 | P+U; H append dispatch6–8 count23 | yes |
| 9395db169b #151 final | preserve status focus | no |
| c822339eb0 #152 | P+U+H companion/offline6 | no |
| 97e52d92ec #153 | P; preserve qualified gates and canonical audits | yes |

All current delta identity references found with exact Git grep, to retarget solely to matching new linear ancestors; original/replacement arrays, historical baseline/ledger identities not rebased:
- cda543 → actual merged #161: docs/compiler-simd-depth.md (dated staged scope truthful #161 atop F5 #159), docs/course-audit/{architecture-compiler-depth-delta,curriculum-compiler-simd-depth-delta}.json.
- 073be93 → new P2A: docs/course-audit/{curriculum-performance-depth-delta,tinydb-performance-depth-delta}.json and tests/tinydb-performance-depth-delta.cjs.
- 79ec19db → new G1/G2: docs/course-audit/{g4a-transfer-delta,g4b-transfer-delta}.json.
- aee96f59 → new corrected G4AB: docs/course-audit/g4c-delayed-retrieval-delta.json.
- 08424680 → new G complete: docs/course-audit/native-prefetch-delta.json and native-prefetch-evidence.md.
- 76d54684 → new P0: docs/course-audit/{architecture-riscv-integration-delta,curriculum-wasm-simd-delta}.json, docs/wasm-simd128-profile.md and tests/architecture-riscv-integration-delta.cjs.
- c822339e → new #152 authored intermediate: docs/course-audit/curriculum-qualified-execution-current-delta.json.

None of five UX paths are native browser source archive members. The only identity-retargeted archive members are docs/compiler-simd-depth.md (all 10 existing archive-advancing stages) and docs/wasm-simd128-profile.md (#151 onward); canonical source index unaffected because docs not indexed native C files. Regenerate canonical tar.gz/manifest from old exact stage archive members and those 1–2 docs using existing canonical tool; assert exact original membership, all other member hashes unchanged, source index byte equality, full original/new generator --check and stage-specific source semantics. Preserve corrected F5 strict POSIX loopback source, all 6 mirrors, current chapter/capstone and manual row, historical F5 reverse 749. No new giant ledger blobs expected, existing 18.2MB/11.8MB remain exact. Do not regenerate old unaffected ledger rows.

## Separate forks after new #153

#160 current exact b699ed46978451e6c87c44fb29e50ea258e7a06d/tree d92b552e7a34d1e367565dc46d3e019e835084b7 in /dev/shm/native-editor-v3-diagnostics; old five 8e1f1ac6d5 → 6c1806351e → e4ed8553ba → 9d79350d54 → b699ed4697. P changes first three stages, never U/S/H/owner. Archive advances pilot/correction/rollout/diagnostics only; carry corrected 1–2 doc membership as above. Preserve exact v3 readiness policy, route/draft, guest bounded diagnostics and historical contracts. Dist three-way source exact as 02ec. No #160 formal guest/hosted qualification implied.

Optional GPU exact d71ac4afb6814555dbcfdcbd464d254865e5b728/tree 617b561d44b1b3696deb6e4bbcda79a7408584b9 in /dev/shm/gpu-course-correction. Two old commits 87c000386f then d71ac4; both U overlap but three-way source merge conflict-free; retain added GPU index/course route content, optional-only progress semantics and corrected fourth-batch oracle. No archive advance by these stages; carry corrected native archive unchanged. Separate optional fork, not mixed with #160. GPU source admission/export separate.

## Execution and acceptance (not performed)

After guarded actual merge proof, create a NEW local bare repo(s) with read-only flattened alternates, tmp indices, unique local refs, independent restored bundles/parent-chain manifests by package. Never modify old branch/object stores or mutate remote. Use existing sol222 helper stage/archive patterns; a small deterministic new overlay instead of full replay from provisional stale F5. 20 linear + optional separate 5 and2 commits. For each stage assert original authored path preservation except explicit intersections above, exact parent/tree, current baseline identity only; verify historic row arrays byte/semantic equality; retain canonical archive path/member deltas. Validate 20/23 IDs from fixed oracle, exactly one new browser command per stage and unchanged old ordered commands, CI unit negative controls (qualification deletion/skip/Clang missing), compilers/native/architecture/static baseline checks and focused browser tests (new owner default, shared nav, hubs, G concept index, Wasm/RISC-V and #160/GPU scoped source). Existing #161 actual and 02ec final audits confirm unchanged hub3413 and final shared nav29413/32191; for new stages run actual targeted ledger check, stop on mismatch; no blind write. Existing shared-nav browser terminal guest portion not locally qualified; no guest claim. Disk 33MB on root, shm ~3.1GB free at plan; keep temporary bare pack/archives in shm, no heavy guest/full checkout, target incremental bundles in shm and independently verify restore. Estimate 3–5m deterministic generation, 5–10m focused validation (resource availability dependent). No authorized normal transport available yet; parent controls evidence backup and remote writes. HOLD until actual #161 merged SHA supplied.
