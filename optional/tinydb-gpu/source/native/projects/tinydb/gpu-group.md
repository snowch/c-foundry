# Optional TinyDB GPU milestone: grouped score aggregates

This follows the optional Phase 0 range analytics checkpoint, and uses the same
immutable, learner-owned `DbColumnSnapshot` and original row IDs/positions.
It does not add SQL GROUP BY syntax, arbitrary grouping keys, a thread owner,
durability, new persistent data, or a required browser/native dependency.

## Contract and exercise

Group every row once, in exactly these three fixed output slots:

| Slot | Score band | Inclusive interval |
| --- | --- | --- |
| 0 | LOW | 0–49 |
| 1 | MIDDLE | 50–79 |
| 2 | HIGH | 80–100 |

For each band, return count, sum, min, max, has_rows, and stable member indices
and IDs. Members preserve snapshot order *within* their group, not sorted by
ID or score. Empty groups have no members and all aggregates zero; a real
zero-score row has has_rows=true. Unused member slots are zero. All bands
together partition the live rows. Max table count is 16 and max total sum is
1600. Invalid inputs and backend errors leave the caller's output unchanged.

The public API is `db_gpu_group`; `db_app_gpu_group` copies the app's actual
table into a new owned snapshot. Use `DB_GPU_CPU_C` explicitly for scalar C.
This describes the source path, not the machine instructions emitted.
`DB_GPU_CUDA` requests only that backend: CPU-only builds report unavailable,
never pretend to dispatch or silently fall back. A CUDA-enabled build may
return an empty result without launching; only a successful nonempty CUDA
request has dispatched=true.

1. Complete the previous checkpoints including the learner's actual table,
   column, F5 range analytics and Phase 0. Run:
   `./gpu-group-run.sh learner`. Initially the new group classification is
   incomplete, so the original tests should fail after prior prerequisites
   are correct.
2. Edit only the TODO in `gpu-group.c` (fixed score classification). Run
   the same unchanged tests. A one-pass scalar implementation appends each
   row directly to its determined band. The independent test oracle instead
   scans original rows separately for each inclusive range; it additionally
   checks the prior F5 portable range analytics.
3. In a CUDA-capable qualification environment, edit the separate TODO
   in `gpu-group-cuda.cu`. Each CUDA thread owns one (logical 4-row batch,
   band) tuple and its five output words. Calculate its partial mask, count,
   sum, min and max. All tail/out-of-range threads must avoid reads/writes;
   do not introduce a race, atomics, global barrier, or output-order
   dependence. The host verifies partition structure, reconstructs IDs and
   indices from the original snapshot, and merges partials in batch order.
   It rejects malformed wire claims; that is not itself a proof of exact
   semantics, so independent tests compare every result.
4. Try boundary inputs 49/50 and 79/80, a zero-score row, a one-row tail,
   full high-band capacity, and old/fresh copies after an update crosses
   bands. Predict which band's counts/IDs/sums change before testing.

Example original ID/score sequence (IDs intentionally not in sorted order):
`(30,90), (10,20), (50,90), (20,0), (40,100), (60,80), (70,79), (80,85), (90,80)`.
LOW: IDs 10,20, count 2, sum 20, min 0, max 20.
MIDDLE: ID 70, count 1, sum 79, min/max 79.
HIGH: IDs 30,50,40,60,80,90, count 6, sum 525, min 80, max 100.
After updating ID 10 to 88, old snapshots keep the original grouping;
fresh snapshots have LOW ID 20, HIGH IDs 30,10,50,40,60,80,90 (sum 613),
unchanged MIDDLE. The native owner test exercises this against the real
SQL parser/app/coordinator/transaction and retained snapshots after owner
destruction.

## Standalone runner contract

From this project directory, `CC=gcc ./gpu-group-run.sh reference` builds
only reference implementations with the common headers and unchanged
tests; learner mode builds only learner implementations.
`SANITIZE=1` additionally enables address/undefined sanitizers. The
CPU-only runner performs three independent executable checks: semantics
and explicit unavailable, host-only injected bridge faults, and actual
native owner snapshots. Injected bridge tests are not CUDA work.

For actual CUDA qualification use the existing pinned Phase 0 simulator
environment and isolated grouped executable, not a host test double.
Compile the selected mode's `table.c column.c analytics.c gpu-group.c`
and common `gpu-group-tests.c` as C17 with
`-DDB_COLUMN_FORCE_PORTABLE -DDB_GPU_GROUP_HAVE_CUDA -I .`; link their
objects with the selected mode's `gpu-group-cuda.cu` using the pinned
CUDA compiler (C++17, shared cudart, compute_70 PTX). Run the executable
with `--require-cuda`, using the actual pinned GPGPU-Sim runtime in its
functional execution mode. The expected kernel name is `group_batches`
and successful semantic marker is `PASS TinyDB grouped GPU: CPU + CUDA`.
Require independent simulator launch evidence; a marker alone is
insufficient. CPU-only execution instead uses `--expect-unavailable`
and must reject `--require-cuda`. Do not link `gpu-group-device-tests.c`
into the real CUDA executable. No timing/performance, physical GPU,
WebGPU, or browser compatibility claim follows from PTX functional
simulation.

Public header and wire contract: `gpu-group.h`, `gpu-group-device.h`.
Native starter files are separate from `.reference/` solutions. The
reference mode is for instructor/qualification use, not a substitute
for learner edits.
