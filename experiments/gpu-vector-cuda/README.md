# External CUDA vector lesson: functional simulator qualification

**This is an isolated optional experiment, not course/browser execution or a
claim about physical GPU hardware, performance, browser/guest CUDA support, or
successful qualification.** It exercises the exact editor CUDA source snapshot
recorded in `lock.json` via the existing published TinyDB simulator image
definition. Local source checks alone cannot establish a successful run.

## External learner procedure

On a non-root x86-64 Linux host with Docker access, Python 3, Bash and at least
30 GiB free disk, use the trusted, exact runner scripts and existing published
TinyDB GPU source kit (or exact accepted course checkout). Build the simulator
once; the build pulls a pinned CUDA image and fetches the pinned simulator
revision, and requires network access. The later vector run needs no network
or actual NVIDIA GPU and mounts neither a GPU nor the Docker socket.

From an exact checkout containing both the optional TinyDB GPU source and this
experiment:

```sh
ROOT="$(pwd -P)"
EVIDENCE="$HOME/cuda-vector-evidence"
mkdir "$EVIDENCE"
bash "$ROOT/optional/tinydb-gpu/source/tools/run_tinydb_gpu_sim.sh" \
  build "$EVIDENCE/image-build"
# Save the editor's cuda-vector.cu locally, or use the exact starter source.
CUDA_SOURCE="$ROOT/experiments/gpu-vector-cuda/cuda-vector.cu"
bash "$ROOT/experiments/gpu-vector-cuda/run-vector.sh" \
  "$EVIDENCE/image-build/image.id" "$CUDA_SOURCE" 9 "$EVIDENCE/vector-01"
SOURCE_SHA="$(sha256sum "$CUDA_SOURCE" | cut -d' ' -f1)"
python3 "$ROOT/experiments/gpu-vector-cuda/verify-vector.py" \
  --evidence "$EVIDENCE/vector-01" --image-id-receipt "$EVIDENCE/image-build/image.id" \
  --count 9 --seed 3 --source-sha256 "$SOURCE_SHA"
```

Alternatively build with `bash tools/run_tinydb_gpu_sim.sh build /absolute/new/evidence`
from the exact published unpacked TinyDB GPU kit. In that case, point subsequent
`run-vector.sh` calls at the immutable image receipt from that kit build.
Use a new evidence directory per run; stop concurrent source edits during
capture. Only run source you trust; this is a Docker-based external exercise,
not a general untrusted-code service. Captured source, source receipts,
compiler/runtime provenance, simulator/config receipts and actual run logs are
retained next to the output. Also retain exact executed host Docker arguments,
actual non-root mountinfo and bind identities, EROFS write refusals for source
and runner, a dedicated writable-evidence sentinel and post-run cleanup proof. A compile/runtime failure is not a passing
semantic mismatch.

The starter allocates three CUDA device buffers, uploads two vectors, launches
one rounded-up grid of 8-thread blocks, synchronizes, downloads and compares
all results to a CPU addition oracle. The simulator runs real NVCC-compiled PTX
with the pinned GPGPU-Sim shared CUDA runtime in functional mode. The oracle
verifies actual readback, including unsigned wrap and nonmultiple tails.
It never substitutes CPU results for device readback.

## Experiments and expected controls (not observed outputs)

- Counts 0, 1, 3, 9, 32, 257 exercise zero, partial blocks, aligned blocks and
  maximum bounded tail; count 0 must return without a device launch.
- Edit only `SEED` from 3 to 9; run counts 9 and 257 and verify with
  `--seed 9` and the changed source digest.
- On an edited copy, change only kernel addition to subtraction. Actual
  execution should reach semantic mismatch exit 1; verify with
  `--kind wrong-arithmetic --seed 9`.
- On an edited seed-9 copy, replace the kernel assignment with the two lines
  below. This deliberately writes a deterministic zero sentinel first, then
  uses a wrong guard; the last valid element alone must be rejected. This
  avoids drawing a conclusion from uninitialized memory.

  ```cuda
  if (i < count) output[i] = 0u;
  if (i + 1u < count) output[i] = a[i] + b[i];
  ```

  Run count 9, expect semantic mismatch exit 1, verify with
  `--kind wrong-tail --seed 9`.
- Invalid count 258 or -1 must produce explicit input rejection exit 2 with
  no launch. For each controlled negative, retain the evidence and run the
  independent verifier; a nonzero exit by itself proves nothing.

The hosted qualification builds the pinned image once, verifies the exact
source/provenance locks before execution, compiles/runs all 12 controlled
variants/counts and verifies all actual output rows independently. Nine
nonzero valid cases must each show one named functional kernel execution,
launch and completion. Actual host qualification evidence and an independent
review are required before any statement that this vector lesson was
qualified. Simulator results cannot establish actual device time,
throughput, memory timing, or physical hardware equivalence.

Current CUDA-only curriculum requalification: exact starter source from
local provisional reviewed candidate3638e27a03670faf444d2788ffc7b2d2125d8659
(path dist/gpu-a/cuda-vector.cu) has only the obsolete introductory comment
changed, but different exact bytes; prior actual run47811689081 qualified
original SHA fcb8b198e3ed021c9ea333ecfda0abf2f3234ab7dbdc3d6340308cc741987c82
only. Fresh actual current twelve cases and nine launches are required;
no historical result is imported as current evidence.

The current verifier also rejects apparent noncanonical whitespace-prefixed
functional event families and requires actual readback rows after the final
functional completion, strengthening strict raw checks without changing
the runner, image, learner CUDA source logic or expected case graph.
