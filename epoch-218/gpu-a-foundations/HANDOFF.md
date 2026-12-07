# GPU programming foundations — integrated exact local implementation

Not a PR, merge, publication or self-approval. Original owner clarification
#154 remains OPEN; this is the cohesive first GPU-A package for independent
technical and learner review, based on the actual current publication/source
rather than the in-flight #165 ordinary PR.

## Exact local source and restoration

- Actual source base **0b2326b73101fc212b8e712227f382c273fac711**.
- Independently reviewed first vector-editor staging parent
  **92036f16cf33ecdc37825f45f2423da0223918bc**.
- Integrated candidate **b4a052d97e06154141423f20c2aa904b615b042d**,
  tree **2cbdcfe4cba058800ba2414b5ce8363c3f7fdf4b**, 2,081 tracked paths.
- Worktree source is isolated in `/dev/shm/gpu-a-foundations/work` and local
  object DB `repo.git` (ref `refs/heads/prepared`). Unchanged fixture sources
  are read-only symlinks to existing exact base; no #165 or current shared
  product source modified. No public/remote operation.
- Combined incremental bundle `gpu-a-foundations-combined.bundle`,
  52,012 bytes, SHA-256
  `50600964fdf35d5ac8de676d9bdb002e6b1ec49c99b3d15f25e8dec64b20d289`,
  prerequisite actual0b2326. Increment from staged92036
  `gpu-a-foundations-incremental.bundle`, 31,128 bytes,
  SHA-256 `1d96992aaa8982b698e84212db2de065de171e60dae7731e51f2865c07a37b1e`.
- Combined independently restored into `restore.git` using only the actual
  base object alternate `/dev/shm/sol218-gpu-standalone/repo.git/objects`.
  Original and restored entire tracked tree byte-equal; all 36 delta
  paths (21 add, 15 modify) byte/mode/blob verified against independent
  restore; all other paths exactly unchanged. See `manifest.json`,
  `restore.log`, `delta.txt`. No required COURSE descriptor, completion
  registry, core source archive, CP16/Part11 lesson source or ordinary CI
  workflow changed.
- Existing source audit ledgers and browser expectations for shared course
  cards/contents adapted to the explicit optional node, not to a twelfth
  required part; generated ledger is **candidate data for independent
  review**, not claimed editorial approval.

## Implemented product

Actual shared Course contents and landing cards show optional GPU programming
after required Part 10 and before required Part 11. Stable 11 required
parts, 78 core chapters, 312 core reading marks, core Resume/skip/navigation,
practice store and TinyDB checkpoints remain intact. Bare Browse/contents
still opens first core chapter. Separate optional descriptor, progress key,
search scope, chapter/lesson routes, breadcrumbs, previous/next and explicit
skip to Part11; existing seven external Part12 subjects and pinned workbook
links retained separately. The original direct vector experiment remains
a legacy route into the integrated GPU part.

Three chapters / eight focused editor-first lessons:
1. Scalar C, SIMD, GPU vector addition.
2. Browser adapter and device capability.
3. Fixed-width bytes, allocation/ownership, copied buffers.
4. Shader module, actual explicit binding and pipeline layouts, compute command.
5. Submit, map/readback, errors, zero/negative guard, Stop and stale receipts.
6. Global invocation IDs, bounded configurable workgroups and tail.
7. CUDA C++ complete external vector kernel and runtime allocation/copy/launch/
   sync/free/error contracts.
8. Cross-API mini-lab: deliberately incomplete multiplication starter, learner
   implementation and independent C/math oracles, unfamiliar count/negative controls.

Actual typed C host source is compiled with the shipped Clang/LLD; independent
fixed C reference and BigInt oracle compare actual captured input arrays.
Distinct host/kernel starters cover add, byte layout, multiply and IDs.
Real edited C/widened math, bounded pointer/copy and immutable attempt source
receipts, exact per-lesson draft/import/download, notes and optional reading
mark, actual byte display, actual API source viewer. Source-derived geometry
is explicitly marked as a plan, not execution. C-only, capability-only,
WebGPU and external CUDA modes distinct; no fake CPU-as-GPU result.
Fixed ABI has one 0–257-element submission, 1 MiB Wasm maximum, 16 KiB
C source / 8 KiB shader and deadlines. Actual WGSL source edits constrained
to guard/result expressions and workgroup sizes 1/2/4/8/16/32/64, not arbitrary
general GPU code/pipeline editing. JS fixed bridge shows actual APIs and
owns bounded three-storage buffers plus readback, explicit layout/pipeline,
sentinel, compiled exact shader, dispatch, map/readback and cleanup; stale
or stopped attempts cannot commit; cleanup is not promised GPU interruption.

CUDA vector sample is unchanged exact staged source (complete, editable)
and remains external-only/unqualified, no fake inline/external vector result.
Specialist's separate exact local external simulator procedure/qualification
is in `/dev/shm/sol218-gpu-vector-cuda-qualifier/HANDOFF.md` (not integrated
or claimed run). Original qualified TinyDB functional simulator evidence is
only the historical exact cases. No physical GPU, GPU shader execution,
functional CUDA vector execution, timing or speedup claim.

## Actual scoped evidence

Independent product review may use **retained** canonical route fixture
`/dev/shm/gpu-a-foundations/route-site`. It contains 115 selected exact
source route assets (every input matched candidate git blob and SHA-256 in
`route-fixture-inputs.json`). Used actual unchanged base
`tools/offline.mjs` to generate immutable release
**e4f6608dd8aa89923147e58241980fc91c9466b6d1620cd1e6cae250787955ce**,
23,546,753 bytes, candidate commit b4a052d. Canonical/immutable copies
hardlinked only within this owned fixture to save disk. `route-release-receipt.json`
is actual generated manifest. Not full course/guest release; supporting
workbook link target/pin checked, not all of its artifact files included.

Run focused tests sequentially (shared resources):
```sh
cd /dev/shm/gpu-a-foundations/work
node tests/gpu-a-contract.mjs
GPU_SITE=/dev/shm/gpu-a-foundations/route-site TMPDIR=/dev/shm/gpu-a-foundations/browser-tmp node tests/gpu-a-browser.mjs
GPU_SITE=/dev/shm/gpu-a-foundations/route-site GPU_OFFLINE_CHECK=1 TMPDIR=/dev/shm/gpu-a-foundations/browser-tmp node tests/gpu-a-browser.mjs
```

Actual result: contract PASS; actual source and final canonical release
browser checks PASS (`focused-browser.log`, `release-browser.log`,
`offline-browser.log`). Chromium real browser, no forced software or fake
adapter. Tested 12 displayed cards vs 11 core parts / 312 core marks,
GPU between 10/11, actual edited seed=9 count3 result 10,1,16,
source download exact bytes + import back + stale receipt state, separate
reading mark and core Resume/marks unchanged, actual byte layout
04 03 02 01, invalid C misaligned bridge pointer rejected, invalid C compile
diagnostic and stale route disposal, independent 17 ID outputs, multiply
3/4294967294/25, CUDA editor real external source, per-lesson notes and source
draft reload, route/search core/default and support title unchanged,
320/390/820/1440 both themes no document overflow. Release browser requests
actually used current pinned gpu-a/host.c and compiler-worker.js;
support URL pinned actual root part12 with selected release. Adapter probe
actual **requestAdapter() returned null**; unsupported nonzero attempt
did not submit; zero was host-only, no GPU commands. No simulated shader,
device or CUDA execution. Actual current route saved offline with App
status: fresh offline reload of edited C lesson compiled/ran same 10,1,16.
No full guest or course release asserted.

Course hub and shared navigation audit ledger regenerated using actual
sources (generated candidate, not independent curriculum approval).
Actual ordinary source audit and mutation gates **PASS**: course hubs 3,343 current fields; shared navigation 28,828 current fields and 31,609 exact delta rows, marks/routes/disclosure/focus/mutation checks; coverage 78 chapters, 312 readings, 478 chapter routes, 29,382 chapter items. Logs
`course-hubs-audit-verify.log`, `shared-navigation-audit-verify.log`,
`coverage-verify.log`.

## Holds and next qualification

Independent source/technical and actual rendered learner reviewers on exact
b4a052d, including generated editorial ledgers. No full ordinary CI, actual
full release/guest or publication qualification, current ordinary #165/#164
not modified; reanchor only after accepted actual base. An actual capable
WebGPU browser device is required for shader compile/readback/negative/tail/
device-loss/offline-device proof; conditional test is ready but adapter-null
environment cannot satisfy it. External CUDA vector actual simulator and
compiler proof separately, then algorithm package GPU-B and learner-owned
Advanced TinyDB GPU-C after accepted CP16. No #154 closure from this package.
