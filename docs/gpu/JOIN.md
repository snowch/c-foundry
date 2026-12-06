# Optional TinyDB GPU extension — join owned snapshots

> Provisional next milestone; no published route, actual join simulator/device evidence, or full learner archive acceptance yet. The exact filter milestone is independently verified in CPU-hosted CUDA functional simulation. Grouped aggregation and bounded joins are distinct optional follow-ups.

Complete your own cumulative TinyDB checkpoints including actual CP16, then the optional filter [GPU-enhanced TinyDB](GPU.md) and grouped [aggregation](GROUP.md) practice when accepted. Revisit CP11's OPERATORS.md and operators.h. A join forms relationships between existing rows, not a merge of databases or new SQL parser.

## 1. Match every equal pair in canonical order

**Outcomes:** separate identity from position, preserve duplicate-score multiplicity, and derive deterministic join order from two separately owned inputs.

A score equijoin forms one pair for each left/right row whose scores are equal after the specified selection. A left score matching two right rows produces two pairs. Repeated scores are not duplicate IDs. IDs are positive and unique inside each input but can overlap across inputs; do not deduplicate by score.

CP11's typed join first applies the selection specs, produces copied (left_id,right_id,score) pairs, and orders them by numeric IDs (first left, then right). This bounded GPU action preserves that order, unlike filter/group outputs in storage order. Each snapshot contains at most 16 rows; maximum pair count is 16×16=256. Either empty side or no matches gives zero pairs. Use valid scores0..100. No nulls, arbitrary expressions, GPU mutation, new SQL or service protocol.

### Predict two actual TinyDB copies

Reuse the left rows from the filter/group exercise. In a second initialized TinyDB app, insert these rows in this order (any valid names may repeat):

| Right position | ID | Score |
|---:|---:|---:|
|0|400|80|
|1|12|90|
|2|300|79|
|3|7|90|
|4|44|0|
|5|2|100|
|6|9|88|

Create separate immutable snapshots. The host sorts owned copies by ID, never the original. For each sorted left row make a mask of matching sorted right positions. Bit j means a match to right position j—not ID j, not its original insertion index.

<details><summary>Compare your predicted masks</summary>

Right sorted IDs: 2,7,9,12,44,300,400. Scores: 100,90,88,90,0,79,80.

| Left sorted ID | Score | Right mask (decimal) | Matching right IDs |
|---:|---:|---:|---|
|10|20|0|—|
|20|0|16|44|
|30|90|10|7,12|
|40|100|1|2|
|50|90|10|7,12|
|60|80|64|400|
|70|79|32|300|
|80|85|0|—|
|90|80|64|400|

The nine ordered triples:

```text
20 44 0
30 7 90
30 12 90
40 2 100
50 7 90
50 12 90
60 400 80
70 300 79
90 400 80
```

Both left score90 rows and both right score90 rows participate: four distinct pairs. Translate positions back to IDs; never use the ID as a bit shift.

</details>

**Check:** if the live owner updates left ID10 from score20 to88 after the old copy, does that copied join gain a pair? No. A fresh left copy gains (10,9,88) at the beginning. Old result nine pairs, fresh ten. Two independent owner snapshots do not thereby share an atomic database epoch; retain each snapshot's own generation and lifetime.

## 2. One worker per left row

**Outcomes:** explain bounded matching masks, tails, stable pair construction and why this is not yet a parallel hash join.

The host sorts local copies by IDs, uploads fixed-width score arrays, requests a CUDA C++ kernel. Each live logical invocation owns a sorted left index, loops over live right indices and sets mask bits for exact score equality. Each writes its own unsigned word. The host validates masks, walks left indices then right positions in increasing order, and copies pairs from the sorted owned rows. GPU completion order is irrelevant.

```text
owned left columns -> sort local copy -> left scores
owned right columns -> sort local copy -> right scores
                          |
                kernel: one mask per left row
                          |
             host validates masks, emits ordered pairs
```

On this nine-by-seven example, at most 63 logical equality tests, 9 live workers, 9 mask words. Scores payload is (9+7)×4=64 bytes; return 9×4=36 bytes; total100 logical data payload bytes. At maximum 16×16, input128, mask output64 bytes; excludes scalar args, runtime overhead, sorting, gathering and other host work. 16 live bits fit in a 32-bit mask. Guard left index, right loop and bit positions, and bound the output capacity to 256 pairs. The actual kernel is join_masks in one block of 32 threads: nine live, 23 excess for this fixture; at maximum 16 live, 16 excess. Either side empty bypasses device work in the enabled backend; CPU-only unavailable is distinct. Two nonempty sides with no matches still require an actual requested computation.

Private result words avoid a shared append counter. No GPU compaction, cooperative reduction, inter-thread output race or hash partitioning is claimed. Optional [Pack surviving tokens in order](https://snowch.github.io/cuda-cpp-lab/v2/compaction.html) and [Investigate stable token routing](https://snowch.github.io/cuda-cpp-lab/v2/token-routing.html) explain other stable placement algorithms. Neither the full CUDA course nor those mechanisms are required here.

### Build it yourself

Read gpu-join.h, gpu-join.c, gpu-join-cuda.cu, device header and independent callers. The raw C-compatible action db_gpu_join(left, right, backend, out) accepts two owned read-only snapshots; the same immutable object may be both sides. DbGpuJoinResult owns pairs plus count, left_count, right_count, backend and dispatched. DB_GPU_CPU_C/DB_GPU_CUDA and OK/INVALID/UNAVAILABLE/FAILURE reuse Phase0. db_app_gpu_join(left, left_spec, right, right_spec, backend, out) composes the actual CP11 typed selections. Its DbGpuJoinStatus has phase (GPU_JOIN_DONE/ARGUMENT/LEFT/RIGHT/COMPUTE), status and original DbSelectStatus for LEFT/RIGHT failure; complete table validation uses the actual column snapshot API. CPU-only unavailable applies even when empty, enabled empty skips bridge; nonempty zero-match still dispatches. Keep earlier sources and provided tests unchanged. Implement the missing scalar score-equality predicate and equivalent CUDA C++ predicate in its own .cu source. Trace argument/snapshot validation, selection modes and status propagation, bounds, requested backend, capacity checks, live mask bits and exact publication-on-success. A selection failure, malformed adapter result or unavailable requested backend is not success, and never publishes a partially built output.

Host validation rejects out-of-range mask bits and false emitted equalities against the original scores. A plausible wrong mask can still drop a valid equal pair or omit one duplicate-score match. Use an independent nested-loop semantic oracle over actual rows, form every selected equal score pair and separately order by (left_id,right_id). Compare all named fields and counts, not padding. Compare CP11 existing nested/merge/hash results where contracts align; that is a useful collaborator but not the independent oracle. No requirement to reproduce their different work counters.

**Practice typed selection:** on original copies select left score [79,90], right [80,90], inclusive, with ID bounds covering all IDs. Predict both selected sets. These six pairs survive: (30,7,90),(30,12,90),(50,7,90),(50,12,90),(60,400,80),(90,400,80). A fresh left after ID10→88 adds (10,9,88). Select with actual earlier app/typed operator code, not a rewritten predicate grammar.

### Extend a separate scratch caller

Keep provided tests unchanged. Make another left app with (ID,score) pairs (20,0),(3,100),(7,0); right app (20,0),(5,100),(2,0). Predict masks/pairs. This includes duplicate scores, both domain endpoints, independent inputs with a shared ID and short lengths. This fixture differs from the included tests; keep them unchanged.

<details><summary>Compare your prediction</summary>

Left sorted IDs3,7,20; right sorted IDs2,5,20. Masks2,5,5. Ordered pairs:

```text
3 5 100
7 2 0
7 20 0
20 2 0
20 20 0
```

Count5. Pair (20,20,0) is valid: identities come from distinct inputs. Try empty right, then one nonmatching right score. Both produce zero pairs, but only the former bypasses launch in an enabled backend.

</details>

For a semantic control, in a disposable copy change only the CUDA equality predicate to a strict comparison or omit a valid right position, keeping memory operations bounded. The independent checker must reject after actual execution; a compile/runtime failure is not sufficient. Restore and rerun; never modify provided tests.

## 3. Preserve owned identities and compare evidence

Retain complete actual CP16 work archive and prior GPU learner edits; use isolated copies with verified source digests. A native POSIX owner test can retain older snapshots and join them after owner destruction. The backend cannot mutate live rows, retain an owner pointer, complete a ticket or change generation/journal. A plain native CPU owner test does not establish CP16 journal-backed service or Browser Linux export/restore integration.

Use the prepared native POSIX helper from the repository root:

```sh
sh native/projects/tinydb/gpu-join-run-cpu.sh learner
# Separate reference-only comparison
sh native/projects/tinydb/gpu-join-run-cpu.sh reference
SANITIZE=1 sh native/projects/tinydb/gpu-join-run-cpu.sh learner
```

Expected completed CPU-only run markers:
```text
PASS TinyDB GPU join exact pairs, independent oracle, real F2 oracle; dispatches=0
PASS TinyDB GPU join host-only injected device controls (no CUDA execution)
PASS TinyDB GPU join native CPU coordinator snapshots, generations 0 and 1
```

The native reference and corrected learner runs have these markers in provisional evidence. The native caller exercises all 289 extent combinations (0..16 each side), additional literal boundary/duplicate cases and actual typed selections; strict simulator mode uses representative shapes, not all 289. The owner fixture is distinct from the nine×seven prediction: actual SQL insert IDs50,5,30 scores90,20,90, retain old generation0, update ID5 to90, take fresh generation1, close/join/destroy owner. Old joined with itself gives five pairs; fresh joined with old gives six, exact left IDs5,5,30,30,50,50; right30,50 repeated three times; all score90. The plain owner native CPU checks raw and actual typed app actions on copies after teardown. No journal CP16 or guest/archive proof follows. CPU SIMD (where previously qualified) is a separate CPU target; no new SIMD join path is implied. A CPU-only unavailable requested CUDA backend must not silently substitute scalar work as CUDA. Empty input without dispatch is not device evidence.

The optional external simulator runner must compile actual CUDA learner edits, check every pair, actual named functional kernel launches/completions and receipts: source-before.sha256 equals container source.sha256, source-after.txt matched, source-attestation.txt (PASS: captured inputs match container inputs and post-run bytes), host-provenance.txt, provenance.txt, cuda-build.log, ldd.txt, config.sha256, simulator.log and launch.txt. Verify the immutable build receipt and only one changed .cu input from positive to negative. Wrong-CUDA-only predicate rejection after actual execution has to be independently confirmed. The external join mode must compile selected table, column, analytics, query, persistence, pager, index, planner, recovery, app, operators and gpu-join C files plus the common caller gpu-join-tests.c as C17 with DB_GPU_HAVE_CUDA and DB_COLUMN_FORCE_PORTABLE, link actual selected gpu-join-cuda.cu with C++17 CUDA12.8 shared cudart compute_70 PTX. Use the prepared join-specific wrapper from the reviewed repository root, on the same qualified x86-64 Linux CPU-hosted Docker environment as the group exercise. Reuse the immutable image receipt and allocate fresh evidence directories:

```sh
# Same receipt from the grouped exercise (or use the default build receipt):
export TINYDB_GPU_BUILD_RECEIPT="$PWD/test-results/gpu-build-01/image.id"
bash tools/run_tinydb_gpu_part12_sim.sh join reference test-results/join-reference-01
bash tools/run_tinydb_gpu_part12_sim.sh join learner test-results/join-edit-01
```

The optional fourth argument selects a separately restored complete TinyDB project directory. Stop concurrent source edits during capture; do not choose reference when testing your learner source. The old Phase0 runner is not a join runner. The combined maintainer gate `bash tools/gpu-sim/part12.sh` first regresses the unchanged Phase0 reference with 36 filter_batches launches, then checks group and join starter/reference/edited learner/CUDA-only semantic negatives, preserving exact evidence in new default subdirectories. It uses completed predecessor verification fixtures, not a complete restored real learner archive.

Strict --require-cuda expects exactly PASS TinyDB GPU join exact pairs, independent oracle, real F2 oracle; dispatches=8, with eight actual named join_masks functional launches/completions including nonempty no-match. launch.txt intended receipt: Functional launch receipt join_masks: launches=8 named=8 all=8 completed=8 expected=8; raw logs must corroborate each functional cudaLaunch, execution and completion and no performance mode. CUDA-only negative must show CPU PASS, one actual launch/completion and exact pair-count comparison failure, no CUDA PASS. Untouched starter fails CPU pair-count oracle before any simulation. No injected fault-test executable is linked into the real CUDA run. No actual new CUDA result obtained yet. Phase0's independently verified filter simulation does not qualify this distinct join. GPGPU-Sim is CPU-hosted CUDA/PTX, neither WGSL, browser WebGPU nor physical accelerator. The browser adapter remains unverified: an equivalent WGSL bit-mask kernel/bridge is a future proposal, not an executable lesson.

**Record:** both snapshot identities/generations, selection specs/order, extents, exact ordered pairs, source/toolchain receipts, backend requested and actual outcome, dispatched status and independent verification. Compare logical equality work (<=256 tests), host sorting, transfer and pair assembly separately, not simulator wall clock or production throughput. No physical timing claim. No CUDA requirement for beginner C, no alteration of the current guest/offline assets or existing completion semantics.
