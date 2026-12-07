# Optional TinyDB external CUDA simulator (phase 0)

TinyDB's browser Linux guest is 32-bit x86. It does not contain CUDA, Docker,
the GPGPU-Sim runtime, or a GPU. This experiment uses the **same TinyDB source**
outside that guest on an x86-64 Linux Docker host or a Linux CPU Actions
runner. It is optional: the ordinary CPU/browser tests and Pages release do
not depend on it.

## Local use

Use a trusted TinyDB checkout on a native x86-64 Linux machine with Docker,
network access for the first build, and sufficient disk space for the CUDA
toolchain (the pinned base's compressed layers alone total 7.84 GB, before
unpacking and compilation). No physical NVIDIA GPU or GPU driver is required.
The run uses no GPU mount, an isolated network, and a private, read-only
source snapshot. Stop concurrent editor changes while the source is captured.
The bounded capture reads the selected files twice to detect ordinary changes;
this is a trusted learner checkout, not a service for running hostile programs.

From the repository root:

```sh
bash tools/run_tinydb_gpu_sim.sh build
bash tools/run_tinydb_gpu_sim.sh reference
bash tools/run_tinydb_gpu_sim.sh learner
```

The reference selects `.reference/{table,column,analytics,gpu}.c` and
`.reference/gpu-cuda.cu`. The learner command selects the editable project
files, not the reference. Work through the learner TODOs before expecting a
pass. A new output directory is required each time. The run reads the immutable
image ID from the build's `image.id` and checks the image platform and pin
labels; it does not rely on the mutable local image tag. If you use a custom
build evidence directory, point `TINYDB_GPU_BUILD_RECEIPT` at its `image.id`.
For example:

```sh
bash tools/run_tinydb_gpu_sim.sh learner test-results/gpu-my-edit-01
```

To run an exported/edited project directory rather than the checkout, provide
its complete path as the third argument (including the common headers and
`gpu-tests.c`):

```sh
bash tools/run_tinydb_gpu_sim.sh learner test-results/gpu-export-01 /absolute/path/to/tinydb
```

First compile and run the C17 CPU-only case with the CUDA backend explicitly
unavailable. Then compile the C17 host objects and the actual selected
`gpu-cuda.cu` using CUDA 12.8, linking shared CUDA runtime and embedding
`compute_70` PTX. The runner requires the runtime to resolve into
GPGPU-Sim's installed library; a real CUDA runtime or CPU substitute cannot
count as a simulator pass. It executes in PTX functional mode with the
SM7_QV100 configuration and requires the strict `--require-cuda` result.
It checks the actual nvcc 12.8 version and the pinned runtime's
`GPGPU-Sim PTX: cudaLaunch ... (mode=functional simulation) on stream ...`
line; a startup banner alone is not evidence of a launch and performance-mode
launches are rejected.

Read the new evidence directory's `source-before.sha256`, `source.sha256`,
`source-after.txt`, `source-attestation.txt`, `provenance.txt`,
`host-provenance.txt`, `cpu.log`, `cuda-build.log`, `ldd.txt`,
`config.sha256`, and `simulator.log`. The build records its Dockerfile hash,
actual build output and local image identity in the separate build evidence.
The compiler input receipts must match the private snapshot before and after
execution. A nonzero exit, wrong runtime, timeout, missing launch/result marker
or mismatched CPU/CUDA answer is a failure, not a successful fallback.

The prototype bounds each run to two CPU cores, 6 GiB memory (no swap beyond
the memory cap), 512 processes/threads, 20 minutes total, 120 seconds per C
compile command, 180 seconds for CUDA compile/link, and 180 seconds for each
execution. Generated files are capped at 32 MiB each in the container and
64 MiB each for host logs. These limits are conservative for the small fixed
TinyDB example but not yet qualified by a successful TinyDB simulator run;
if a host cannot enforce or meet them, report the limitation as a failure
rather than changing the backend. Build is separate (network allowed,
30 minute timeout), and needs the full CUDA disk footprint.

## Hosted feasibility experiment

The phase-0 workflow runs only on the exact prototype branch
`prepared/epoch-215/gpu-tinydb-phase0`. It builds once on Ubuntu 24.04 then
tests the GPU learner starter with completed prior TinyDB milestones (it must
fail the CPU semantic oracle before CUDA), the untouched reference, and
solutions compiled from the actual learner C and CUDA starter files with
equivalent predicate edits. It then changes only the CUDA lower-boundary
predicate and verifies that it reaches an actual functional-mode launch and
the CUDA result comparison, where it must fail. Other source digests must
remain identical. A build or runtime failure is not accepted as either
negative result. It uploads logs, hashes, and edited CUDA sources, not a
simulator image. Combined uploaded evidence is capped at 128 MiB; an over-
budget run fails and retains only a small budget summary. The workflow does not deploy or modify the course's regular
gate. Standard hosted disk availability can vary; a build failure is evidence
of an unmet environment prerequisite, not a pass.

## Pins and attribution

The toolchain choices are based on [CUDA C++ Lab's pinned simulator
configuration](https://github.com/snowch/cuda-cpp-lab/blob/ed30ac7274f312705c53d0de2170c8d1d4881bd1/docker/cuda-sim.Dockerfile).
That course's original material is copyright © 2026 Christopher Snow, all
rights reserved; the TinyDB runner is separate code and does not vend a copy
of the other course. Its [existing hosted CUDA workflow
success](https://github.com/snowch/cuda-cpp-lab/actions/runs/44904772588)
used the same Dockerfile pins but did **not** test TinyDB.

- Linux amd64 CUDA 12.8 base:
  `ghcr.io/accel-sim/accel-sim-framework:ubuntu-24.04-cuda-12.8-minimal@sha256:1ae7da75d01d7b1317621c7a8f8b0f507a6e26182232f0ebfc38beb45ed3362d`
- [GPGPU-Sim commit `c3eeb6d19016960ab66789efdd8a3200cc30222a`](https://github.com/gpgpu-sim/gpgpu-sim_distribution/tree/c3eeb6d19016960ab66789efdd8a3200cc30222a)
  and [upstream COPYRIGHT](https://github.com/gpgpu-sim/gpgpu-sim_distribution/blob/c3eeb6d19016960ab66789efdd8a3200cc30222a/COPYRIGHT).
  GPGPU-Sim has redistribution conditions and includes components with their
  own notices; the source repository is fetched on demand and retained in
  the built image. The CUDA SDK/base retain their own terms.
- The selected CUDA SDK is not repackaged as a browser asset. No simulator
  image is checked into C Foundry.

This is a correctness and architecture exercise, not a physical GPU benchmark.
Functional mode is not a timing or performance measurement, and these results
do not establish browser WebGPU/WGSL support, native CUDA hardware speed,
or performance of arbitrary GPU code.
