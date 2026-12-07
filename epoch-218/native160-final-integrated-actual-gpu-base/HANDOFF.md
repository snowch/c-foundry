# #160 exact integrated native + #154 GPU export on actual accepted GPU main

Local-only exact source successor on actual signed #163 main. All prior learner/native changes remain with native author; this final stage changes only optional GPU package provenance + deterministic artifacts. No remote mutation, no actual new CUDA run, no broad compatibility/pin relaxation.

## Actual ancestry and exact deliverables

- Actual accepted #163 main **`0b2326b73101fc212b8e712227f382c273fac711 / 6c929ee808db5d9b1b14de1dfee0afb773839d3d`**. Verified in authoritative Git DB `/dev/shm/sol218-gpu-standalone/repo.git`.
- Native author's exact four-stage reanchor on actual main:
  - `0d5e39223dd981a88609943100e535731a25bbac / 4ae53e235be35a9b924a5eb47e5beb32a86974cd`
  - `15b2f539af50d711e9a010363622b06e248af497 / e1df7faeb77c7573ced9daec82c04dc412a2c745`
  - `6b77fe53a31c332c937c8720e4952f9d1d0d91a3 / cc6ee3c5dd84d65818475b2ceb05ff0e10902d0c`
  - `182e1cfb640a2f43042626adfdfe67e80e918e77 / 5e8deb1a46d2a3b21ecb13c6533c4d9333705016`, exact native predecessor in `/dev/shm/sol244-native160-final-on-gpu.git`.
- Final integrated fifth stage **`17a8454eacf58c0af98182f06201f14e110ac624 / 732c1ebc878f9fa5fdffb8edf3d735b8cbcb0729`**, direct parent182e1, ref `refs/heads/prepared/160-gpu-provenance-on-accepted-gpu`, separate DB `/dev/shm/sol244-native-gpu-actual-provenance/repo.git` and exact sparse 65-input fixture `work`.
- Fifth stage exactly 3 modified paths, no additions/removals/mode changes: `optional/tinydb-gpu/source-provenance.json`, `dist/assets/optional-tinydb-gpu-source.tar.gz`, `dist/assets/optional-tinydb-gpu-source-manifest.json`. All other 2133 paths in exact 2136-file tree unchanged. No native/CI/test/runner/docs/UI edits. Exact previous provisional 6b1415 retained separately; actual provenance predecessor is182e1, not bfd0.
- Scoped fifth-stage bundle **`native160-gpu-provenance-actual.bundle`**, 24145 B SHA256 `844fdff5e8bf318b38c76b2f7ab3df7bf904b65892401a2ed691499f159e959e`, predecessor182e1 prerequisite, independently restored `restore.git` with candidate absent before fetch, full tree identical and all3 delta bytes independently verified.
- Complete five-stage combined bundle **`native160-integrated-actual-gpu.bundle`**, 2154368 B SHA256 `de18e9f4ebd7b196570b2dd2b4282b303069c471fd7a3e7fe29edf325b731732`, exact actual main0b2326 prerequisite. Independent restore `restore-combined.git` used only actual-main object store alternate, neither final native predecessor nor combined candidate existed before fetch. Full recursive tree exact; all93 actual main→combined changed path blobs checked byte-identical in independent restore, native stage ancestry verified. 
- Scoped `manifest.json` 2881 B SHA256 `73422fd3b5ad0c9218059e7e709886ab39365fd72f17c92b57670298da2fb9eb` and complete **`integrated-manifest.json`** 36639 B SHA256 `79e6a006b69dfa3b16b1ef2ee460842887888ea2f66d1db926d17a29dd30c815`. Full tree listing SHA256 `309499dd1140148aea34f386ee75fbad38b7cb338dfb3e7c13679db7c05a05a9`. Full compatibility proof `compatibility-proof.json` SHA256 `195d1803724c075400028523918c0168f49cbf62f8285b04751dd67a7cbba388`.

## Exact core/optional source compatibility

Actual old accepted GPU core1465 members, 1728866 B SHA256 `744037fd0a8f851695fa57d9ad3f55270a116c8c3807acc9c3160d6c797f13a9` blob `7e8165805c93f9f334c7a3e786bb735b589226bf`. New exact native core1473 members, 1770481 B SHA256 `ecaf14eccd667ac25ee6fb2c87530454a0071ee29edfc06820b7c322d7f57ec6` blob `f1258fc4514ddde0939b3488dfab6087952c903d`. Full **98** CP16 project members exact path, bytes, mode, type, uid/gid/mtime, SHA/blob unchanged. All **50** selected required source/compiler inputs and **54** historical GPU source bytes/modes exact. Ordinary non-TinyDB archive drift exactly8 additions (native docs/tools) +2 changed integration tools, no deleted path. 
Only provenance fields `prepared_course_predecessor` exact182e1 and `canonical_core_source_archive.bytes/sha256/git_blob` retargeted; prior actual F5, historical and selected records unchanged. SHA256 `b1229ee9199038f7404fa185cbd3363a71a5a5e4ea2b73f24bf46a45bba1c9b2`. Relative to independently prepared provisional bfd0 retarget, only predecessor ID differs. Deterministic unchanged exporter verified exact58 members (54 historical+4 integration), only provenance bytes differ; member metadata, other58-1 bytes and helper unchanged. 
- New optional archive99075 B SHA256 `48e951a713fa5daee4ec1efb05620e3a2f064c701ee0fe6ba4476f87ecc85ae5`
- Manifest13770 B SHA256 `81f9488ea02300af38eada7ab052621396505238dd5bfcc3728c6a17bb849668`; only archive identity and single source-provenance member record differ.
- Helper6228 B SHA256 `6a3657717de1edb7d73f294e3170ded26b8bec630575a10c7ed41ca96d1b9b36` unchanged.

## Completed exact source-scoped evidence

- Fresh verified/unpacked exact current optional source and new exact current prepared reference root `qualification/current-prepared`; `qualification-preparation.json` SHA256 **`4dc5902a2bd729c01bebe6f5dee2ba68cc338fbb1dd98c5d73619db26c8f546c`**, actual154 file records all size/SHA/mode independently checked, exact actual native predecessor and core provenance metadata. Compared to prior actual b737 prepared root: only file record source-provenance differs. Receipt distinct from provisional bfd0. No current simulator execution.
- Actual prior GPU core/new provenance and current native core/old GPU provenance both fail before output creation. Same exact whole-archive pin policy (not a general compatibility rule); provisional metadata with same identical new archive bytes is not evidence of actual accepted successor, exact release/provenance/receipt lock distinguishes.
- Actual prior independently reviewed b737 functional simulator launcher expected graph functions reconstructed fresh exact current graph, byte-identical input-digests SHA256 **`f2db6394597a35cc5238fdb3fcd357f5d72ccbfd1a9bdec97f8c02f55ed16c27`**, 13 expected cases and214 expected named launches. Prior actual GPGPU-Sim run47776737843 pertains to previous b737 production source, not fresh integrated source qualification. 
- Full independent `tests/optional-gpu-export.py` PASS: deterministic two fresh exports and checked-in archive exact, historical source/containment/unpack/collision/UID1000 unreadable refusal, complete source/scratch byte/mode/file+directory inventories, actual uncovered CPU reference and edited learner filter/group/join, compiled starters and semantic wrong negatives. No actual GPU execution.
- No full duplicate checkout/site/browser build; actual native author owns integrated exact source-only release and optional online/offline regression. 
- Exact source/graph receipt evidence supplied to parent, source author and CI specialist. No remote operation from this agent.

## Mandatory next gates

Actual GPU #163 predecessor production verification and owner authorization remain required before any #160 remote handoff. Independent content/source and technical review of exact integrated candidate. Actual combined ordinary hosted CI and sealed current individual/cumulative learner gates; real guest/native companion qualification, actual integrated source-only browser export regression on exact current build (online/offline exact optional/core downloads→verify/unpack→prepare→native CPU filter), then complete production-style guest offline/hosting. Fresh independent actual functional simulator qualification on exact current public source/graph and prepared receipt; preserve historical evidence as prior scope only. Physical GPU/WebGPU remains unverified. No merge/PR/remote authority follows from source-prep PASS.

