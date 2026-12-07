# Optional TinyDB GPU extension — grouped aggregation

> Provisional next milestone, not a published course. The exact first milestone (filter/stable selection/filtered aggregate) has independently verified CUDA functional simulation on a CPU host. This grouped operator still needs its own evidence. Actual F5/CP16 acceptance and Part 12 integration remain held. Browser WebGPU adapter/device is still unverified.

Complete all sixteen previous TinyDB checkpoints in your own project, then the first optional [GPU-enhanced TinyDB exercise](GPU.md). Keep your actual learner tree and prior GPU source edits; do not replace them with reference sources. No CUDA course completion, GPU hardware or CUDA toolkit is needed for the native C portion.

## 1. Predict a partition, not three unrelated filters

**Outcomes:** define a group, predict grouped masks and aggregates, and preserve storage order in each group.

A group is a subset of rows sharing a defined key. This exercise has three fixed inclusive score bands: low 0–49, middle 50–79, high 80–100. Every valid score belongs to exactly one band. No SQL NULLs, dynamic keys, hash collisions or new GROUP BY syntax. Each public group's output carries ordered positions and IDs, count, SUM, min, max and presence; masks are private device partials (predict them to trace the wire protocol, not a public result field). An empty group has zero count/SUM/min/max and false presence. A group containing score 0 is nonempty. The inputs come from the actual copied DbColumnSnapshot, not another database.

Reuse the first GPU exercise's nine records, in storage order:

| Position | ID | Score |
|---:|---:|---:|
|0|30|90|
|1|10|20|
|2|50|90|
|3|20|0|
|4|40|100|
|5|60|80|
|6|70|79|
|7|80|85|
|8|90|80|

**Predict first:** draw each band's masks for positions 0–3, 4–7 and 8. Within each band, copy IDs in storage order, not ascending ID. Compute count/SUM/min/max. What changes if the database updates ID10 to score88 after the copy?

<details><summary>Compare your prediction</summary>

| Band | Masks | Positions | IDs | Count | SUM | Min | Max |
|---|---|---|---|---:|---:|---:|---:|
|low|10,0,0|1,3|10,20|2|20|0|20|
|middle|0,4,0|6|70|1|79|79|79|
|high|5,11,1|0,2,4,5,7,8|30,50,40,60,80,90|6|525|80|100|

All have rows. Count adds to 9; SUM adds to 624. The masks partition the live bits: 10 OR 0 OR 5 = 15, 0 OR 4 OR 11 = 15, 0 OR 0 OR 1 = 1. Pairwise AND between bands in each batch is zero. The old columns retain these results after the update. Fresh low contains only position3/ID20, masks 8,0,0, count1, SUM/min/max0 and presence true. Middle unchanged. Fresh high gains position1/ID10, masks7,11,1, count7, SUM613, min80, max100. Fresh total SUM692.

</details>

**Check:** are total count and SUM enough to prove grouping? No. Assigning a row to the wrong group or exchanging equal-scoring identities can preserve them. Compare exact per-group membership, masks, ordered identities and aggregates against an independent row oracle.

## 2. One worker per batch and band

**Outcomes:** extend the existing five-word partial protocol; understand private outputs and combine stable groups.

Phase0 evaluated one range per four-row batch. Here one CUDA C++ logical invocation owns a batch × band. It reads at most four live scores, applies the band's predicate, and returns a disjoint five-word mask/count/SUM/min/max partial. The C host combines partials for each band and gathers copied IDs by increasing storage position. Count actual workers and excess threads from the delivered launch; guard both worker and lane before memory access. Empty input bypasses device work in an enabled path, not an unsupported request.

For n=9 there are 3 batches × 3 bands = 9 live worker assignments in one block of 32 threads, leaving 23 excess workers. The kernel maps slot to batch=slot/3 and band=slot%3; output is batch-major, band-minor, five words per slot. Max n16 gives 12 live workers, 20 excess. Bands are not CUDA blocks, four logical rows are not hardware SIMD lanes, and no inter-thread reduction is required.

```text
owned scores -> slot0 (batch0, low)
                slot1 (batch0, middle)
                slot2 (batch0, high)
                slot3 (batch1, low) ... etc.
                host merges per band in increasing batch/lane order
```

**Predict partials:** first batch low [10,2,20,0,20], middle all zero, high [5,2,180,90,90]; second low all zero, middle [4,1,79,79,79], high [11,3,265,80,100]; tail high [1,1,80,80,80], other bands all zero. Each partial has five unsigned 32-bit words; nine signed 32-bit scores give 36 input bytes and 9×5×4=180 returned bytes, 216 logical payload bytes. At n=16 input64, output240 bytes. Excludes scalar args, staging, runtime metadata and CPU work. Maximum SUM per group is 1600. This is not measured traffic or timing.

A shared histogram might have competing increments; that alternative needs a different race-free design. Optional CUDA C++ Lab links: [Count token destinations safely](https://snowch.github.io/cuda-cpp-lab/v2/histograms.html), [Add values across a block](https://snowch.github.io/cuda-cpp-lab/v2/reduction.html). Neither atomics nor cooperative inter-thread reduction is required here, and these lessons are not additional prerequisites.

### Build it yourself

Read gpu-group.h, gpu-group.c, gpu-group-cuda.cu, gpu-group-device.h and independent tests. The actual C-compatible actions are db_gpu_group(snapshot, backend, out) and db_app_gpu_group(app, backend, out). DbGpuGroupResult contains bands[LOW,MIDDLE,HIGH], backend, dispatched; each DbGpuGroup has count, indices, IDs, SUM/min/max, has_rows and zero unused member slots. DB_GPU_CPU_C/DB_GPU_CUDA and DB_GPU_OK/INVALID/UNAVAILABLE/FAILURE reuse Phase0. CPU-only rejects even empty CUDA requests; CUDA-enabled empty input skips bridge. A successful nonempty CUDA result alone has dispatched=true. Keep prior sources and provided callers unchanged. Complete the TODO in band_for_score (one-pass scalar classification), then independently the CUDA key classifier in group_batches. The scalar path appends directly to its chosen band; device partials are separate. Use the delivered fixed domain and exact device-word order; the C linkage interface does not make .cu ISO C.

Before publishing a candidate, check live mask bits, matching mask/count, valid aggregate bounds, zero extrema/SUM in empty partials, pairwise disjoint band masks whose union covers all live bits. Preserve stable positions/IDs. Such structural checks cannot prove correct membership or exact SUM. The independent oracle traverses actual table rows with separate fixed-band inequalities and directly gathers expected positions. Compare all named fields, not C padding.

In a disposable copy of learner source change an inclusive band boundary so 50 is grouped incorrectly, keeping defined and bounded work. Predict which mask/count/SUM/IDs change. The independent checker must reject after execution; such a boundary case may fail structural wire validation before full-field comparison. The prepared hosted CUDA-only negative subtracts one from score79 only when a previous member exists in the same partial. The first affected group holds 50 and79: true SUM129, wrong SUM128, still between 2×50 and 2×79. Its mask, count and extrema remain valid; the independent exact aggregate comparison, not a range check, must reject it after three actual group_batches launches. A compile/runtime infrastructure failure is insufficient. Restore the correct predicate and rerun; do not weaken provided tests.

### Extend a separate caller

Create a separate scratch caller, keeping provided tests unchanged. Insert six rows with IDs 72,3,19,45,9,80 and scores 49,50,79,80,0,100. Predict all named fields, including the two-row tail. It differs from the provided boundary fixtures; check the public named fields, infer the expected private masks from positions.

<details><summary>Compare your expected fields</summary>

| Band | Masks | Positions | IDs | Count | SUM | Min | Max |
|---|---|---|---|---:|---:|---:|---:|
|low|1,1|0,4|72,9|2|49|0|49|
|middle|6,0|1,2|3,19|2|129|50|79|
|high|8,2|3,5|45,80|2|180|80|100|

Count6, SUM358. Delete ID72 from the live app/table, then take a fresh owned column snapshot. The old snapshot stays unchanged; the fresh low band contains only score0: presence true, count1, SUM/min/max0. An empty group differs.

</details>

## 3. Verify actual scope

Run the actual native learner C source and separate reference, then compare each band to the previous Phase0 scalar range action and CP10 analytics. Neither collaborator replaces the independent row oracle. CP10's verified optional native CPU SIMD path is a separate comparison only where supported; no new SIMD grouping path is implied. A scalar-source label does not prove every emitted instruction.

For an actual concurrent application, take a complete owned app+generation snapshot through the existing API, then copy columns. The backend never mutates live rows, retains an owner pointer or changes generation, journal or ticket status. A native plain-coordinator snapshot test is not a test of CP16's journal-backed service or guest/restore pipeline.

From the repository root, use the prepared native POSIX helper:

```sh
sh native/projects/tinydb/gpu-group-run.sh learner
# Separate reference-only comparison
sh native/projects/tinydb/gpu-group-run.sh reference
# Optional native sanitizer check
SANITIZE=1 sh native/projects/tinydb/gpu-group-run.sh learner
```

Expected completed CPU-only run markers:
```text
PASS TinyDB grouped GPU: CPU + explicit unavailable
PASS TinyDB grouped host-only C ABI fault controls (no CUDA execution)
PASS TinyDB grouped actual CPU owner snapshots (generations 0, 1)
```

The native reference and corrected learner markers have been observed in provisional local implementation evidence; complete actual restored predecessor learner/guest remains held. The third caller initializes the actual app using SQL INSERTs, creates its plain POSIX coordinator, takes generation0, offers/collects ID10→88, takes generation1, and closes/joins/destroys the owner before computing both groups on retained copies. The first caller independently scans source rows and cross-checks F5 portable analytics; its own fresh fixture additionally deletes ID50 and inserts ID15 score50, so predict middle IDs70,15 / SUM129, high SUM523 (distinct from the native owner-only update above). it covers all n0..16 and all 81 possible four-lane band assignments (3^4). The second caller injects faults in an explicitly separate host executable. None are simulated CUDA execution.

The external runner must compile selected table.c, column.c, analytics.c and gpu-group.c plus unchanged gpu-group-tests.c as C17 with DB_COLUMN_FORCE_PORTABLE and DB_GPU_GROUP_HAVE_CUDA, then link actual selected gpu-group-cuda.cu as CUDA C++17 using pinned shared cudart and compute_70 PTX. Use the distinct prepared group runner mode, not the old filter-only invocation. On an x86-64 Linux host with Docker and sufficient disk (the pinned CUDA base alone is 7.84 GB compressed), from the reviewed repository root:

```sh
# One-time build (only when needed, with adequate storage):
bash tools/run_tinydb_gpu_sim.sh build test-results/gpu-build-01
export TINYDB_GPU_BUILD_RECEIPT="$PWD/test-results/gpu-build-01/image.id"
# Separate comparison using .reference implementations:
bash tools/run_tinydb_gpu_part12_sim.sh group reference test-results/group-reference-01
# Select actual learner files (optional final argument = exact restored project path):
bash tools/run_tinydb_gpu_part12_sim.sh group learner test-results/group-edit-01
```

Every evidence directory must be new; stop concurrent edits during bounded input capture. If the qualified pinned image already exists, use its immutable build receipt instead of rebuilding. The default receipt is test-results/tinydb-gpu-sim/build/image.id. The complete maintainer gate, `bash tools/gpu-sim/part12.sh`, uses fresh default evidence subdirectories under test-results/tinydb-gpu-sim, first regresses the unchanged Phase0 reference (36 actual filter_batches launches), then checks both new operators' starter/reference/edited learner/CUDA-only negative. Do not conflate the fixture qualification with restoration of your own complete CP16 archive.

Strict --require-cuda expects PASS TinyDB grouped GPU: CPU + CUDA with 42 actual group_batches launches, named functional executions and completion records (16 nonempty prefixes, 3 extremes, 21 pattern tables, 2 old/fresh cases). CPU-only --expect-unavailable is not that. Inspect launch.txt: intended receipt is Functional launch receipt group_batches: launches=42 named=42 all=42 completed=42 expected=42; actual log must contain matching functional cudaLaunch, named execution and completion records, no performance mode. For the CUDA-only negative, expect a CPU PASS, three functional launches/completions, exact aggregate-comparison failure, no CUDA PASS. The untouched learner starter must fail the independent count comparison before CUDA. Both new CUDA paths are still unrun in this draft. Full setup and limits: tools/gpu-sim/PART12.md. Require separate reference and actual edited source results, actual named functional launches/completions and strict all-field oracle. Check the immutable image receipt, source-before.sha256 byte-identical to container source.sha256, source-after.txt (all matched), source-attestation.txt (PASS: captured inputs match container inputs and post-run bytes), host-provenance.txt, provenance.txt, cuda-build.log, ldd.txt, config.sha256, simulator.log and launch.txt. Verify original/edited source hashes and that only the .cu changes between positive and wrong-result variants; the negative must reach semantic rejection after execution. A preceding filter simulation PASS is not grouped simulation evidence. Explicit backend unavailability is not scalar success disguised as CUDA. Empty input without launch is not GPU execution.

The qualified Phase0 isolated run recorded 36 actual functional filter launches each for reference and corrected learner; wrong CUDA predicate rejected after two launches. This was CPU-hosted simulation of CUDA PTX, not WGSL, physical accelerator or performance. Grouped computation needs its own evidence; actual browser WebGPU is unverified. A proposed equivalent WGSL path is not an executable lesson. Keep the ordinary C Foundry offline assets, current guest and completion semantics intact. Keep the whole actual CP16 archive and every prior learner edit/digest; the external simulator is a separately provisioned x86-64 Linux host path, not i586 Browser Linux.

**Explain:** the bounded GPU decomposition checks each live score for each band (up to 3N logical classifications), and the host merges partial streams. The actual scalar path already chooses one band in one pass. The design favors straightforward ownership/verification, not efficiency. Neither thread count, payload bytes nor simulator elapsed time implies physical GPU throughput.
