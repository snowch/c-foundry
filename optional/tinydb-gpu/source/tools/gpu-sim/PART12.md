# Optional TinyDB GPU Part12 simulator qualification

This branch-only experiment extends the already qualified Phase0 functional
simulator proof. It reuses the existing Dockerfile, pinned image builder,
filter-regression runner, launch-mode checker and artifact-budget script.
The earlier Phase0 gate and regular course workflows are unchanged.
This is x86-64 Linux CPU-hosted PTX functional execution, not a GPU hardware
benchmark, browser WebGPU/WGSL execution, or proof of physical speed.

With Docker and enough disk for the CUDA toolchain (7.84 GB compressed
base layers before unpacking/build), run from a trusted checkout:

```sh
bash tools/run_tinydb_gpu_sim.sh build
bash tools/gpu-sim/part12.sh
```

The build is done once. The unchanged Phase0 reference regression runs on its
actual old source. Then there are four cases per new milestone:

1. The actual new GPU starter (prior milestones complete) must fail its CPU
   independent result oracle before any CUDA launch.
2. The untouched reference passes CPU and strict CUDA execution.
3. A solved learner copy, using explicit edits of the actual starter C/CUDA
   files and completed prior milestones, passes both.
4. Only the edited CUDA translation unit changes. Grouped analytics subtracts
   one conditionally from the sum of score 79 when a prior group member
   exists. The first such group has scores 50 and 79 and a wrong but
   structurally admissible sum of 128. Join omits valid equal score-zero
   pairs. Both negatives must compile, run in functional mode and fail the
   exact independent semantic oracle, never generic failure.

Positive reference/learner group runs require 42 actual launches (16
nonempty prefixes, 3 extremes, 21 exhaustive band-pattern batches of
tables, 2 old/fresh snapshots); join requires 8. The negative group and
join have 3 and 1 launches respectively. Prior filter regression requires
36. Each actual launch must have a matching named kernel execution and
completion marker emitted by the pinned simulator, with no performance-mode
launch. These are correctness evidence only, not performance statistics.

A learner's own project can also be selected without hiding a reference:

```sh
bash tools/run_tinydb_gpu_part12_sim.sh group learner test-results/group-edit-01 /absolute/path/to/tinydb
bash tools/run_tinydb_gpu_part12_sim.sh join learner test-results/join-edit-01 /absolute/path/to/tinydb
```

Use `reference` only to explicitly select `.reference` implementations.
Source-mode selection applies to every linked module. A complete prior
milestone and a complete new learner solution are needed for learner success.
Source capture reads each selected regular file twice, requires no concurrent
edits, bounds total input at 2 MiB, and uses a private read-only snapshot.
The before/container/after hashes must agree. A fresh evidence directory is
required. This experiment is not a service for executing untrusted programs.

Both workloads use the qualified immutable build receipt ID, pinned image
labels, actual CUDA 12.8 compiler and GPGPU-Sim revision, shared simulator
runtime linkage, the pinned SM7_QV100 config, no real accelerator, no network,
read-only inputs, the same Docker resource limits (2 CPUs, 6 GiB memory,
512 pids), 120s C compile/180s CUDA compile and execution timeouts, 20 min
per invocation, and file-size caps. The hosted workflow (60-min total)
uploads no container image or binaries; the same 128 MiB aggregate
artifact guard applies. No ordinary CI/Pages or release change follows
from a prototype pass alone. A successful Phase0 run did not establish the
new group or join correctness: actual new hosted logs are required.
