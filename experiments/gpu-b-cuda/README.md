# External CUDA GPU-B algorithm lessons: functional simulator qualification

**Isolated optional experiment, not Browser Linux CUDA, WebGPU or physical GPU
execution, hardware performance measurement, course acceptance or a claim
that this source has already been successfully qualified.** The CUDA C++17
source and 18 literal lesson fixtures are exact reviewed GPU-B editor bytes.
This external runner uses the already published TinyDB pinned simulator image
definition and real NVCC-compiled CUDA PTX. It never substitutes scalar C or
Python output for actual simulator readback.

## External learner procedure

Use a trusted non-root x86-64 Linux Docker host with Bash, Python 3 and at least
30 GiB free disk. Build the simulator image once (network required for the
pinned CUDA base image and pinned simulator git revision); later vector/
algorithm runs need no network or hardware GPU. The Docker run mounts the
copied source and runner read-only, the dedicated evidence directory
read-write, no GPU/socket, caps resources and records actual container
argv, mountinfo, non-root identity, EROFS refusal and cleanup. Only run trusted
source; this is not a general service for hostile arbitrary code.

From the exact trusted checked-out experiment containing the published
optional TinyDB simulator builder:

```sh
ROOT="$(pwd -P)"
EVIDENCE="$HOME/gpu-b-cuda-evidence"
mkdir "$EVIDENCE"
bash "$ROOT/optional/tinydb-gpu/source/tools/run_tinydb_gpu_sim.sh" \
  build "$EVIDENCE/image-build"

# Use the editor's saved algorithms.cu or the exact checked-out starter.
CUDA_SOURCE="$ROOT/experiments/gpu-b-cuda/algorithms.cu"
bash "$ROOT/experiments/gpu-b-cuda/run-algorithms.sh" \
  "$EVIDENCE/image-build/image.id" "$CUDA_SOURCE" "$EVIDENCE/compact-01" \
  compact 7 2 2 9 4 3 8 11 0
SOURCE_SHA="$(sha256sum "$CUDA_SOURCE" | cut -d' ' -f1)"
python3 "$ROOT/experiments/gpu-b-cuda/verify-algorithms.py" \
  --evidence "$EVIDENCE/compact-01" --image-id-receipt "$EVIDENCE/image-build/image.id" \
  --source-sha256 "$SOURCE_SHA" -- compact 7 2 2 9 4 3 8 11 0
```

The existing published unpacked TinyDB GPU kit's
`bash tools/run_tinydb_gpu_sim.sh build /absolute/new/evidence` can be used
instead to create the exact pinned image receipt. Point subsequent algorithm
runs at that immutable receipt. Each evidence directory must be new; stop
concurrent source editing while capturing. The compiled binary stays inside
the run's evidence build directory and is excluded from hosted uploaded evidence.

The operation names are `neighbor`, `group-sums`, `reduce`, `local-scan`,
`scan`, `compact`, `gather`, `scatter`, `transpose` and
`tiled-transpose`. Both transpose modes take `ROWS COLS` before the values.
There are nine algorithm lessons and ten CLI modes. Integer words and
arithmetic are unsigned 32-bit; maximum 257 words. Output is actual raw
JSON readback plus synchronized CUDA pass markers and actual named simulator
events. Compaction returns selected count then stable original indices and
unused UINT32_MAX slots. Empty input is host-only with no allocations or
launches.

## Qualification graph: expected controls, not observed outputs

The exact 18 lesson fixtures cover all ten modes: zero, partial group tails,
unsigned wrap, scans, duplicate/none/all compaction, reverse gather/scatter
and rectangular layouts. Three extra bounded cases cover recursive
257-element reduction (three passes), maximum 257-element hierarchical
scan (three passes), and a 9x9 tiled transpose crossing both block dimensions.

Two source edits deliberately remain executable and memory-safe in the
bounded cases; actual source exit 0 is insufficient:

- On a copy, remove the group offset from `add_offset`, replacing
  `out[i] = prefix[i] + offsets[i/W];` with `out[i] = prefix[i];`.
  Run `scan 1 2 3 4 5 6 7 8 9`. The independent correct last prefix is 36;
  wrong local-only last prefix is 0. Verify with
  `--variant wrong-scan-offset`; the learner verifier reports the expected
  controlled mismatch and returns 1, even though the CUDA program returned 0.
- On a separate starter copy, replace only
  `out[1u+scan[i]]=i;` with `out[1u+scan[i]]=n-1-i;` in `compact`.
  Run `compact 7 2 2 9 4 3 8 11 0`. The output will use reflected indices
  instead of stable original indices. Verify with
  `--variant wrong-compact-index`; independent verifier returns 1 if the
  actual controlled wrong result occurred. Neither edit is treated as a
  successful learner answer.

Invalid unsigned word `4294967296` and invalid matrix shape
`transpose 2 3 1 2` must reach the compiled program and exit 2 with no
readback or launch. A generic compile/runtime failure never counts as
semantic rejection or valid input refusal.

The hosted experiment builds the pinned image once and independently checks
25 exact cases (21 correct, two controlled wrong-result, two invalid-input),
46 expected named functional launches/executions/completions. It requires
exact per-case NVCC/runtime argv, compiler/simulated CUDA runtime/config,
source hashes/binds/cleanup, actual exact kernel/functional-completion/synchronized-pass chronology, and all
actual readback values after the final synchronized marker against an independent unsigned oracle and literal
lesson fixtures. The maximum cases are bounded by the source's own 257
element limit. The actual simulator evidence must be independently reviewed;
these expectations are not actual results. No comparison of simulated timing
or physical throughput is claimed by either layout variant.

The actual execution command uses GNU `stdbuf -oL -eL` for line-buffered
stdout and stderr; the unchanged CUDA source emits synchronized host pass
markers on stderr, while the simulator reports named functional events on
stdout. This avoids delayed outputs being mistaken for actual order. Every
pass must show launch, exact named execution, completion, matching source
marker, then any next launch, and final readback after the final marker.
Noncanonical apparent event lines also fail, including for zero/invalid input.
