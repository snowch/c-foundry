# GPU-enhanced TinyDB — first optional extension

> Draft for review, based on the prepared CP16 project. This is not a published course or a claim that CUDA simulation or WebGPU runs on your device. The portable project check, CUDA simulation qualification and browser WebGPU qualification are separate. The last two are not yet established for this extension.

Complete [checkpoint 16](SERVICE.md) in your own TinyDB tree. Keep all sixteen earlier modules. This optional extension starts from your existing database; it does not make a new database, increase its capacity, change its SQL grammar, start another server or change its transaction/log/checkpoint rules.

## Lesson 1 — One query, one immutable input

**Outcomes:** distinguish row identity from row position, select a closed range of scores, and explain why the same copied input can be evaluated by different processors.

CP9 and CP10 already gave you a copied column snapshot and composed inclusive-range analytics. Read [COLUMN.md](COLUMN.md), [ANALYTICS.md](ANALYTICS.md) and [OPERATORS.md](OPERATORS.md). CP12–16 gave you the owner, copied generation, retained versions, journal and local service. Keep them. A GPU is another processor for some computation, not a replacement for any of those ownership contracts.

An **immutable input** here means an owned copy that no caller changes during this operation. It is not a new SQL table, a protected memory page or a borrowed pointer to an owner's live rows. Obtain a complete owned application snapshot through the existing owner API when working with the concurrent service. Copy columns from that app with `db_column_snapshot`. Keep the generation with the caller's snapshot; the backend receives scores, not a live owner, lock, journal, generation or socket. In the sequential app convenience action, take a fresh column copy from the initialized app each call. Never cache a pointer to its table for later use.

**Predict first.** Insert these nine records into your own initialized TinyDB app, using its ordinary INSERT path or the existing typed transaction path. Names may be any valid names; only IDs must be unique (the included fixture repeats the name "row"). The labels below show the storage order, not sorted IDs.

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

For score range [80,90], make one 0/1 selection flag per row: 1 when both inclusive inequalities hold. Draw the three four-row masks (bit 0 is lowest position in its batch). Predict the output positions and copied IDs, count, SUM, min, max and whether the result has rows. What happens to the selected rows if the table updates ID 10 to score 88 *after* the snapshot?

<details><summary>Compare your prediction</summary>

```text
flags:     1 0 1 0 0 1 0 1 1
masks:     5 10 1
positions: 0 2 5 7 8
IDs:       30 50 60 80 90
count:     5
sum:       425
min:       80
max:       90
has_rows:  true
```

This is the CP10 fixture. The conceptual flags become three packed four-lane masks and one partial aggregate per batch. Both rows with score 90 are distinct and selected; IDs are not sorted. The upper bound excludes 100. The last row is live even though its batch is incomplete. The old copy still returns this result after the update. A *new* snapshot returns flags 1 1 1 0 0 1 0 1 1, masks 7,10,1, IDs 30,10,50,60,80,90, count 6, sum 513, min 80, max 90. A row with score 0 is a real row, not a missing row.

</details>

### Understand the contract before editing

Read `gpu.h` and the independent C project caller. The action `db_gpu_analytics(snapshot, lo, hi, backend, out)` evaluates an owned `DbColumnSnapshot`. `db_app_gpu_analytics` takes a fresh copy from a sequentially accessed app. The result includes a `DbAnalyticsResult` and an explicit actual-backend label. Choose `DB_GPU_CPU_C` or `DB_GPU_CUDA`. Check `DB_GPU_OK`, `DB_GPU_INVALID`, `DB_GPU_UNAVAILABLE` and `DB_GPU_FAILURE`; `out->dispatched` is true on a successful nonempty CUDA request only. Validate nonnull arguments and separate valid storage, logical count 0..16, positive unique IDs, scores 0..100, valid inclusive range 0..100 and backend choice before indexing or issuing a request. A rejected operation leaves the previous result untouched. An unknown backend is invalid; an unavailable backend is reported separately; execution failure and malformed returned batch words report failure; no silent fallback from a failed requested path. Nothing may mutate the snapshot or database.

Take three views of the *same* computation:

- **Scalar C:** one source-level loop applies both inequalities to each live score. This is a source implementation label, not proof that the compiler used exactly one physical execution unit per iteration.
- **CPU SIMD:** existing CP9/CP10 `PORTABLE` and `AUTO` semantics. SIMD applies one instruction to multiple data lanes. `AUTO` alone does not prove SSE2 was emitted or executed; it may choose scalar. Revisit CP10's real optional x86-64 packed compare/SUM experiment when that target is present. Browser Linux remains i586; Wasm SIMD128 is a separate compiler/runtime target only where qualified, not this native C project's GPU backend.
- **GPU computation:** one logical CUDA invocation owns one four-row batch and returns a mask and partial aggregates. The CPU gathers the selected IDs in storage order and combines integer partial aggregates. CUDA C++ simulated execution and browser WebGPU are different implementations of that idea, not interchangeable binaries.

**Build it yourself:** keep the existing sixteen modules untouched. In the new `gpu.c`, implement the missing inclusive predicate in `scalar_batches` and trace the supplied validated dispatch and assembly code. The four-row batch accumulates five uint32_t words: mask, selected count, sum, min, max. For each match set that lane's bit, add score once, initialize/update extrema and increment count. The C host walks only active positions and appends selected positions/IDs in order, verifies mask and partial shapes, combines partials and sets `has_rows`. A maximum score sum is 16 × 100 = 1600; no modular overflow or floating-point tolerance is needed. Empty selection has zero count/sum/min/max and false `has_rows`, including a nonempty table with no matches. This typed contract is *not* SQL NULL semantics. Build the candidate result locally and publish it only after every step succeeds.

For the original fixture, predict the five transferred words for each batch before looking below:

| Batch start | Mask | Count | Sum | Min | Max |
|---:|---:|---:|---:|---:|---:|
|0|5|2|180|90|90|
|4|10|2|165|80|85|
|8|1|1|80|80|80|

A zero-count batch has zero sum/min/max. The host adds 180+165+80 and takes extrema only from nonempty batches. Structural validation rejects bits outside live lanes, inconsistent count/mask and impossible aggregate bounds; it is not a proof that the predicate chose the right rows or computed the right aggregates. Only the independent semantic caller establishes those results.

In the prepared integration tree, run the optional **native POSIX CPU** helper from the repository root (no CUDA toolkit):

```sh
sh native/projects/tinydb/run-gpu-cpu.sh learner
# A separate comparison against .reference/ sources:
sh native/projects/tinydb/run-gpu-cpu.sh reference
```

The incomplete learner starter fails before its new predicate matches independent expected results. Once corrected, the native CPU-only run should report these three markers:

```text
PASS TinyDB optional GPU milestone: CPU + explicit unavailable
PASS TinyDB host-only injected device fault controls (no CUDA execution)
PASS TinyDB GPU extension native CPU owner snapshots (generations 0, 1)
```

The helper first links the four actual learner modules table, column, analytics and gpu with the independent caller; it then checks injected adapter faults in a separate host-only executable and the actual initialized app/parser/ordinary POSIX coordinator in another executable. The fault controls use a test-only adapter, not real CUDA; the owner caller uses a native POSIX CPU owner with generation-aware owned snapshots, not CP16's journal-backed service or an actual guest/restore run. The full sixteen-module CP16 contract remains a separate prerequisite. The reference choice compiles the separate reference implementations; it does not overwrite your learner files. A pass is not a simulator/device pass.

Use the independent caller against actual rows, not against another copy of your implementation. The independent runner should walk original rows with two ordinary inequalities and compare every selected order, mask and aggregate. Separate reference sources are for comparison, not substitutes for your learner source; do not modify the provided tests to make a failure pass.

**Understanding check:** Which output values can identify a stable selection: the count, the sum, or the ordered copied row IDs and positions? Compare your answer: count and sum alone can tolerate a swapped pair, omitted match paired with a false match, or other errors. Check all named result fields and the masks as well.

## Lesson 2 — Send scores; recover a complete, ordered result

**Outcomes:** trace a CUDA C++ kernel invocation owning a four-row batch, use both outer and inner tail guards, and distinguish logical transfer payload from measured traffic.

Optional preparation in the existing CUDA C++ Lab (external links require internet):
[One thread, one element](https://snowch.github.io/cuda-cpp-lab/v2/one-thread-one-element.html),
[More threads than elements](https://snowch.github.io/cuda-cpp-lab/v2/more-threads-than-elements.html),
[From CPU array to GPU result](https://snowch.github.io/cuda-cpp-lab/v2/from-cpu-array-to-gpu-result.html).
Read their short explanations; all indexing, bounds and transfer concepts required here are repeated below. You do not need the matrix multiplication, attention, softmax or full CUDA course first.

CUDA C++ uses a **kernel**, code intended for many logical threads. A **block** is a group of those threads. In a one-dimensional launch a thread's global index is `blockIdx.x * blockDim.x + threadIdx.x`. In this first TinyDB CUDA kernel, a global index identifies a four-row logical batch rather than a single row. For nine scores, ceil(9/4)=3 batches; the actual launch uses one block of 32 threads, of which just indices 0,1,2 own live batches. A first guard rejects threads whose batch start is >=n. An inner loop visits at most four scores and checks base+lane<n before reading. Thread 2 owns only row 8. Empty input is host-only in a CUDA-enabled build; in a CPU-only build, even an empty CUDA request returns unavailable. There is no inter-thread reduction, warp synchronization or inference about physical execution time here. This simplest ownership contract is deliberately not a high-utilization GPU design.

**Diagram in words:**

```text
owned DbApp copy -> db_column_snapshot -> scores[0..n)
     IDs remain in owned C snapshot           |
                                       copy fixed-width scores
                                              v
                                CUDA C++ predicate kernel
                      one partial for each live four-row batch
                                              |
                           copy 5 fixed-width words per batch
                                              v
      C host: validate partial shapes -> gather by increasing position
         -> masks, positions, IDs + combined count, sum, min, max
```

No native struct containing size_t, pointers, enum values or padding crosses the device boundary. Use the fixed-width interface in `gpu-device.h`: signed 32-bit scores in, five unsigned 32-bit words per logical batch out (mask, count, SUM, min, max). Range and extent are explicit scalar arguments. For n=9, 9 × 4 = 36 bytes of score payload and 3 × 5 × 4 = 60 bytes of returned partials: 96 data payload bytes, excluding scalar arguments, host work, runtime overhead, padding and any other implementation-specific allocations. IDs remain on CPU. At n=16 those arrays have 64 and 80 payload bytes respectively. This is not measured memory traffic; an integrated GPU does not eliminate API copies and completion ordering. The kernel calculates partial filtered aggregates, and the C host combines them and gathers ordered IDs. Do not claim a distinct GPU tree reduction, device-side ordered compaction or physical performance.

**Edit the kernel in `gpu-cuda.cu`** (CUDA C++, not ISO C). In `filter_batches`, replace the placeholder condition with the inclusive predicate, retaining both guards, the five-word result and checked runtime scaffold. Trace the actual pattern:

```cpp
uint32_t batch = blockIdx.x * blockDim.x + threadIdx.x;
uint32_t base = batch * DB_GPU_LANES;
if (base >= count) return;
for (uint32_t lane = 0; lane < DB_GPU_LANES && base + lane < count; ++lane) {
    int32_t score = scores[base + lane];
    // Replace the placeholder condition here.
    // On a match: update mask, count, sum, min and max.
}
// The invocation owns exactly one output span of five uint32_t words.
```

The C-compatible host interface uses C linkage for exported functions. That permits C object files to link against the CUDA C++ adapter; it does not make .cu ISO C, or legal to compile with plain C17. Check the results of allocation, copies, launch and completion/readback. Only return validated output after successful completion; clean up every owned resource on all paths. The host uses distinct initialized arrays and checks batch mask/count/extrema/aggregate structure before gathering. A plausible but wrong returned partial can pass these checks; the independent row-scan oracle catches such semantic failures.

Use the pinned CUDA C++ Lab desktop/simulator environment via the separately qualified project runner, not a new toolchain in the browser guest. On a compatible external x86-64 Linux machine or authorized CPU-hosted runner, the pinned CUDA 12.8 toolkit compiles CUDA C++ to compute_70 PTX; the GPGPU-Sim simulator executes that CUDA program with SM7_QV100 configuration and functional mode. The runtime library must demonstrably resolve to GPGPU-Sim, rather than CUDA's ordinary stub. This path is CUDA simulation **on a CPU host**; no NVIDIA GPU or hardware throughput measurement is implied. The C code still uses your actual CP16 learner project. A browser's CUDA C++ Lab examples are useful separate investigations, not proof that your TinyDB program ran there.

The prepared external runner (not yet qualified for this TinyDB extension) expects a compatible x86-64 Linux Docker host with network for the first image build and substantial free disk. The pinned base compressed layers alone total 7.84 GB before unpacking and build. Do not attempt setup without enough space. On a qualified host, from the root of the reviewed source tree:

```sh
# One-time setup only if the required image is absent and capacity permits:
bash tools/run_tinydb_gpu_sim.sh build test-results/gpu-build-01
# Use the immutable image receipt from that build:
export TINYDB_GPU_BUILD_RECEIPT="$PWD/test-results/gpu-build-01/image.id"
# An independent reference comparison:
bash tools/run_tinydb_gpu_sim.sh reference test-results/gpu-reference-01
# Actual learner sources:
bash tools/run_tinydb_gpu_sim.sh learner test-results/gpu-my-attempt-01
```

Every output directory, including build and reference, must be new; use another suffix for each new attempt. Stop concurrent editor changes while the source is captured. The runner checks the immutable build image ID/pin labels; it uses a bounded read-only private snapshot of selected trusted learner sources, not a hostile-code service. A separately exported complete TinyDB project directory can be the third argument to the learner command; use the exact restored tree and retain the common headers and caller. The supplied runner builds four C17 translation units (table, column, analytics, gpu) plus the actual caller, then the CUDA C++ adapter; the previous complete CP16 validation is separate, not silently replaced by a four-source check. The runner requires a simulator-resolved shared CUDA runtime, nvcc 12.8, the pinned configuration, and the strict `--require-cuda` result. A qualified run must end with `PASS TinyDB optional GPU milestone: CPU + CUDA` and contain a functional launch line of the form `GPGPU-Sim PTX: cudaLaunch for 0x… (mode=functional simulation) on stream …`; not just a simulator startup banner. The checker rejects performance-mode launches. Before acceptance, read `source-before.sha256`, `source.sha256`, `source-after.txt`, `source-attestation.txt`, `provenance.txt`, `host-provenance.txt`, `cpu.log`, `cuda-build.log`, `ldd.txt`, `config.sha256` and `simulator.log` in the new evidence directory. Require matching capture/container-input digests and the checked post-run source receipts, including `PASS: captured inputs match container inputs and post-run bytes`. The build separately records the image ID, pin provenance and Dockerfile hash. A nonzero exit, timeout, mismatch or missing launch/strict success is failure or unavailable, not a successful fallback. See `tools/gpu-sim/README.md` in the prepared integration tree for the pinned versions, evidence and environment constraints.

The simulator image is an optional external dependency, not a Browser Linux package, inline C17 compiler feature or normal C Foundry offline download. The normal 32-bit i586 guest/1 GiB environment is not the simulator environment. If you have no qualified external runner, complete Lesson 1's portable exercise; record simulator status as unavailable rather than pretending a CPU-only run used it. Do not download a multi-gigabyte image on a space-constrained device.

**Run an independent prediction:** locate the existing [80,80] range case in `gpu-tests.c` on the nine-row fixture. Before inspecting its expected values, predict exact flags, masks, ordered positions, IDs and aggregates. Keep all provided tests unchanged. Then deliberately replace >= with > in your CUDA predicate, run the independent checker when the simulator is qualified, and predict why it rejects equality. Restore >= and require the full check again. A compile error is not a successful wrong-result rejection; the checker should reject an executable that produces wrong output.

<details><summary>Compare your prediction</summary>

```text
flags:     0 0 0 0 0 1 0 0 1
masks:     0 2 1
positions: 5 8
IDs:       60 90
count:     2
sum:       160
min:       80
max:       80
has_rows:  true
```

This fixture has equal boundary scores and a surviving last row. An erroneous strict lower predicate returns zero matches. A missing last row returns only one 80. Swapping the two selected IDs can preserve count, sum and extrema while still violating stable order.

</details>

**Extend your own caller, not the provided tests.** In a separate scratch test file, initialize your nine-row table, take a column snapshot, call the new action for a novel range [79,85], and independently check the literal masks, positions, IDs, count/SUM/min/max and presence. Link the same actual learner C modules as in the portable helper (with your own new caller instead of gpu-tests.c). On a qualified simulator, use the same five-word predicate logic and compare this prediction as a separate exercise; the provided runner's fixed suite remains unchanged.

<details><summary>Compare your independent extension</summary>

```text
masks:     0 14 1
positions: 5 6 7 8
IDs:       60 70 80 90
count:     4
sum:       324
min:       79
max:       85
has_rows:  true
```

Batch 0 has no selected rows and zero partial fields; batch 4 has mask 14, count 3, sum 244, min79, max85; batch 8 has mask1, count1, sum80, min80, max80. This case tests both inclusive endpoints and the tail.

</details>

**Understanding check:** If invocations run in an unpredictable order, why can the host preserve input order? Because each invocation writes its own disjoint partial span, and the host later visits completed masks in increasing batch and lane position. It does not use arrival/completion order. A true device-side stable compaction exercise would need a different contract (for example prefix positions), discussed in [Pack surviving tokens in order](https://snowch.github.io/cuda-cpp-lab/v2/compaction.html); not claimed here.

## Lesson 3 — Compare results, not processor names

**Outcomes:** interpret actual backend outcome, verify fresh vs intentionally old data, and state the evidence needed for a device or performance claim.

Exercise the original fixture and edited range on the portable C path and the same copied columns on the qualified simulator, if available. Confirm exact order, masks and count/SUM/min/max/presence, not a checksum alone. Also walk the included test fixture of seven rows: IDs 17,3,91,8,21,13,4 and scores 70,20,20,99,100,0,50. For [20,70], the old selected IDs are 17,3,91,4 with masks 7,4 and sum 160. The test updates ID17 to score0, deletes ID3, inserts ID14 score60, then calls the fresh app action. Predict the new IDs 91,4,14, positions 1,5,6, masks 2,6, sum 130, min20, max60. Compare every field. These predictions are independent expected values, not an asserted terminal transcript. Use the original CP10 `PORTABLE` / `AUTO` action for a CPU comparison; report SSE2 only with actual target-guarded evidence. Trace the supplied native owner caller: initialize the app using real parsed INSERT statements, create/start its ordinary POSIX coordinator, take a generation0 owned snapshot, offer and collect the typed update of ID 10, take a generation1 snapshot, then close/join/destroy the owner. The old result 425 and fresh result 513 remain valid after the owner is destroyed. This native CPU-only check uses the existing plain coordinator, not the journal-backed CP16 service pipeline. The latter and guest integration require separate evidence. Record the old and new generation separately from the backend label. The backend never publishes a write, changes a transaction generation or completes an owner ticket.

Keep experimental outputs labeled by actual run, with target/toolchain/version and whether a nonempty dispatch occurred. An empty **input** in a CUDA-enabled build needs no dispatch (dispatched=false); a nonempty input with zero matches still requires computation. The backend request is not evidence of execution. Unavailable CUDA in the CPU-only build (even for an empty input) must not silently substitute the scalar result; if you choose the scalar path afterward, show it as a separate scalar success. Likewise an error after launch must be a failed attempt, not an empty selection or success. The caller may explicitly retry a known available C path, preserving the original reason.

| Path | What can be established here | What it does not establish |
|---|---|---|
| C17 portable | Actual learner C contract on its build target | Particular native instructions, hardware speed |
| Native CPU SIMD | Existing compiled and verified x86-64 path, if present | GPU operation or universal SSE2 |
| GPGPU-Sim CUDA C++ | Actual edited compiled CUDA functional simulation, after qualification | WGSL execution, physical GPU speed or tablet support |
| Browser WebGPU | Actual browser API shader compilation, dispatch, readback only on supported verified adapter | CUDA equivalence automatically, physical GPU identity or throughput |

**What about WebGPU?** In the preceding browser feasibility prototype, actual learner C sources compiled locally and produced the CPU reference, including fresh offline tab compilation. The shader language is WGSL, not C or CUDA. The small explicit C-to-JavaScript bridge is not a general `webgpu.h` implementation. A browser then needs a secure context, `navigator.gpu`, an available adapter, a device and applicable limits before an actual nonempty kernel can run. Both adapter requests returned null on the verification environment. No WGSL shader compilation or nonempty result has been verified there. This is not a simulator failure; the paths are separate. Do not make a GPU success claim because C reference output matches an expected vector.

A future TinyDB WGSL port could use the same fixed-width score and five-word partial arrays, treat `global_invocation_id.x` as batch index, guard both batch and live-lane bounds, dispatch the workgroups, copy completed output into a mapped readback buffer and reconstruct the identical host result. This is a proposed dataflow, **not an implemented WebGPU exercise**. A separate bridge must pin the immutable request across asynchronous completion, reject stale/cancelled attempts, validate device limits and readback extent, and keep existing learner work. The prototype's editing/compilation, real shader diagnostics, device failure/recovery, fresh offline GPU and actual-device evidence still need supported-device tests before a published WebGPU editing exercise. Stop cannot promise interruption of already-submitted GPU commands.

### Explain the work, not a speedup

There are at most 16 rows. Even input copies and output gathering may outweigh parallel predicate work. For N live rows, the kernel performs N logical score tests (two comparisons where neither short-circuits), returns ceil(N/4) partials, and the host examines live mask bits, combines partials and gathers K matches. CPU analytics already validates, copies, intersects masks and gathers rows. A comparison of logical operations is not a comparison of elapsed time or device traffic. No simulator timing is a physical GPU measurement. Review [Measure a GPU kernel fairly](https://snowch.github.io/cuda-cpp-lab/v2/measure-a-kernel.html) before claiming any future performance result: correct equivalent work, clearly separated setup/upload/compute/readback, repeated comparable measurements, platform, variation and limitations. No benchmarking is required for these 16 rows.

**Record your evidence:** input snapshot generation (if used), range, logical count, selected order/aggregates, actual execution backend, exact source digest, result status, compiler/target, whether any device or simulator submission occurred. For unsupported or untested paths, record that fact. Report the first independent failure and what you changed, rather than checking only that compilation succeeded.

### Save and transfer actual work

Before any external run, finish the preceding learner command in your own Browser Linux tree and export the full work archive (not the unedited course source archive). Record identities of the earlier modules from the guest:

```sh
cd ~/work/c-foundry
make project PROJECT=tinydb-service
p=native/projects/tinydb
for f in table query persistence pager index planner recovery app column analytics operators transaction coordinator versions journal service; do
    sha256sum "$p/$f.c"
done > tinydb-cp16-before.sha256
```

Keep the untouched backup. On the external host, inspect and extract that archive into a fresh temporary directory, check all sixteen digests and rerun the ordinary learner CP16 contract. The new project build must compile the real learner files, not select .reference via hidden defaults. Keep the new `gpu.c` and `gpu-cuda.cu` edits and their digests separately; do not import host binaries or replace the preceding sixteen files. Keep the prior backup until a fresh restore verifies the actual learner project and portable target. Follow the course's existing export/import and archive recovery guide, as in CP10. The prepared runner commands above still need actual simulator evidence; export/import handling for the new files must be verified before publishing this reading. Neither is currently asserted to exist in the released course.

### Later milestones (not required)

Only after the first correct bounded operator is accepted should grouped aggregates (bounded score keys, independent count and sum per group, zero/overflow/order contract) and then batched joins (duplicate-pair preservation, bounded result capacity and stable row identities) be designed. These will reuse the same established operator/backend contract and actual learner TinyDB. No GPU mutation, new SQL syntax, resident-buffer benchmark, group-by or join implementation is part of this first checkpoint.
