# Optional TinyDB GPU source export — external Linux only

This small archive contains the actual editable optional TinyDB C/CUDA
filter/aggregate, grouped aggregation, and bounded ordered equijoin work:
public APIs, CUDA bridge contracts, independent C callers, CPU-only fault and
owner controls, learner TODOs and separate reference implementations,
pinned simulator build/runner scripts, original guides and historical workflow
recipes (inactive under historical-workflows/). It contains neither a CUDA
toolchain nor an executable GPU nor a complete pre-solved TinyDB project.
This is an optional source export, not the normal core course/guest archive.

Source provenance: 54 retained exact historical paths (21 Phase0 + 33 group/join
and runner), mapped to original paths and bytes in source-provenance.json.
The original independently verified functional simulator runs 47633951696
(Phase0 exact 3f2f45cc...) and 47690948636 (combined exact 9c9dbf1b...) used
CUDA 12.8.61 and CPU-hosted GPGPU-Sim. They establish historical named
functional launches and independent results, not current package simulator
qualification, GPU hardware speed, browser WebGPU/WGSL, Android, or the
learner's own completed CP16 archive. Original guide statuses reflect the
historical branch at authoring time. The current optional package retains their
exact bytes and supplies this current setup separately.

## Choose your path

- CPU checks need a native Linux/POSIX shell and C17 compiler (e.g. GCC).
- CUDA functional simulation additionally needs **x86-64 Linux**, Docker with
  required resource limits, network for first image build and substantial disk.
  The pinned CUDA base alone has 7.84 GB compressed layers before extraction
  and compilation. Do not attempt on a space-constrained tablet, in the
  32-bit x86 Browser Linux guest, or in the browser command workspace. No
  physical NVIDIA GPU/driver required. The runner uses no GPU mount and no
  network during execution. The giant toolchain is **not** in the course's
  ordinary offline assets. A CPU-only pass/explicit unavailability is not a
  CUDA simulator pass.
- For learners without that host, Part12's scalar C workbook still runs in the
  existing real browser-local C/Wasm command workspace. No fake GPU Run button.

## Verify and unpack the optional export

Download these **three** release-pinned files from the Part12 course:
optional-tinydb-gpu-source.tar.gz, optional-tinydb-gpu-source-manifest.json,
optional-tinydb-gpu-unpack.py. Save them together. Do not execute a downloaded
helper from an untrusted origin; compare its actual release identity first.
On a trusted Linux host, use a new directory name:

    python3 optional-tinydb-gpu-unpack.py \
        optional-tinydb-gpu-source.tar.gz \
        optional-tinydb-gpu-source-manifest.json gpu-source

The helper checks the archive and its own exact SHA256, bounds expanded bytes,
validates the exact member names/modes/hashes and only writes a NEW directory.
It does not use tar extractall or overwrite an existing directory. A collision,
untrusted symlink, corrupt/missing member or wrong manifest refuses extraction.
Keep the downloaded originals. If a browser adds a filename suffix, use the
actual downloaded path in the corresponding argument.

## 1. Native reference and real learner C checks

For a reference-only check, also download the ordinary **core source-only**
archive c-foundry-browser.tar.gz from the same release. This is not the guest
image. From the downloads directory containing the new gpu-source directory,
enter that extracted package once:

    cd gpu-source
    python3 prepare_qualification.py \
        --core-archive ../c-foundry-browser.tar.gz \
        --destination ../gpu-reference

This requires the exact compatible core source archive (SHA and 98 project
members recorded in source-provenance.json); no core source replacement or
guest manipulation. It reconstructs a separate fresh qualification tree from
that archive's exact *pristine* project and verified 54 optional files, checks
50 predecessor inputs, and writes a source preparation receipt. It performs
**no** Docker build or simulator launch. From that same gpu-source working
directory on native Linux, run the three commands separately:

    sh ../gpu-reference/native/projects/tinydb/run-gpu-cpu.sh reference
    sh ../gpu-reference/native/projects/tinydb/gpu-group-run.sh reference
    sh ../gpu-reference/native/projects/tinydb/gpu-join-run-cpu.sh reference

These select all previous .reference implementations and separate optional
GPU references. Require actual independent CPU results, explicit CUDA
unavailable, actual host-only injected fault controls, and CPU owner snapshot
checks. Join requires the actual F2 typed join oracle and dispatches=0. These
are selected native tests, not current guest/CP16 archive acceptance.

For your own learner project, export/verify the full CP16 work archive by
the existing course procedure, then restore your own completed project on
a separate external Linux host. Locate the **TinyDB project directory** in
that restored copy, not the repository root or existing optional edits. Run
the predecessor checkpoint tests first. From gpu-source:

    python3 apply_project.py \
        --from-project /absolute/path/to/restored/tinydb \
        --to-scratch /absolute/path/to/new/tinydb-gpu \
        --receipt /absolute/path/to/new/tinydb-gpu-copy-receipt.json

Set real paths. New destination must not exist or be inside original project.
The helper checks the exact provided headers/reference contracts and CP16
markers, preserves edited learner C files and all prior regular file bytes and modes
in a fresh scratch copy, refuses existing GPU path collisions, and adds only
32 exact optional project files. Directory names, including empty directories,
are preserved; destination directories are private. It never writes to the
original project or substitutes previous references for learner sources. Both
complete pre-write snapshots explicitly enumerate every directory and refuse
on any listing, stat or read failure, including inaccessible nested files or
directories; the helper never changes original permissions. It verifies the
entire new scratch inventory, not only selected modules. Files with special
type, special regular-file permission bits, symlinks, .git and over 64 MiB/4000
entries are refused rather than silently discarded. Stop concurrent editors during copy. The optional receipt
is a separate NEW JSON file outside both projects, recording every prior/new
file path, bytes, SHA256 and mode, all directory names, and complete inventory
digests. The receipt itself is not a CP16 or GPU pass. Keep it with your own
backup; it contains your relative filenames. A previously started GPU learner
tree should be retained and worked in directly: do not apply this initial export over existing GPU edits.

Read the three exact historical exercise guides in docs/gpu/ and public
headers in the optional package. Edit the actual learner TODOs in the **new
scratch project directory**: gpu.c and gpu-cuda.cu, then gpu-group.c and
gpu-group-cuda.cu, then gpu-join.c and gpu-join-cuda.cu. Keep the supplied
tests and .reference solutions unchanged. The intended original CPU starter
tests fail until the corresponding TODO is solved. In separate shell commands
after setting your actual scratch path (replace the example):

    learner=/absolute/path/to/new/tinydb-gpu
    sh "$learner/run-gpu-cpu.sh" learner
    sh "$learner/gpu-group-run.sh" learner
    sh "$learner/gpu-join-run-cpu.sh" learner

Independently predict/test surviving IDs, all fields, bounded group partition and
join pairs. Change a predicate/boundary purposely in a disposable scratch
copy; compile and require independent semantic failure, then restore your
correct learner version. Do not change the oracle to accept a wrong result.
Keep existing sixteen checkpoint files and tests independent.

## 2. External functional simulator — only if provisioned

From the prepared gpu-reference qualification root (which has all exact
predecessor sources for explicit reference runs), on the appropriate Linux
x86-64 Docker host, read tools/gpu-sim/README.md, PART12.md and the exact
Dockerfile. Build pinned image once, only with adequate capacity:

    cd ../gpu-reference
    bash tools/run_tinydb_gpu_sim.sh build test-results/p12-build-01
    export TINYDB_GPU_BUILD_RECEIPT="$PWD/test-results/p12-build-01/image.id"
    bash tools/run_tinydb_gpu_sim.sh reference test-results/p12-filter-ref-01
    bash tools/run_tinydb_gpu_part12_sim.sh group reference test-results/p12-group-ref-01
    bash tools/run_tinydb_gpu_part12_sim.sh join reference test-results/p12-join-ref-01

Use the actual pre-existing qualified image receipt instead of rebuilding if
available and compatible. Do not assume a mutable tag suffices. Every output
directory must be new. Stop concurrent edits while the bounded private source
snapshot is captured. After solving the learner C and CUDA TODOs, use explicit
learner mode and the actual new learner scratch path:

    learner=/absolute/path/to/new/tinydb-gpu
    bash tools/run_tinydb_gpu_sim.sh learner test-results/p12-filter-edit-01 "$learner"
    bash tools/run_tinydb_gpu_part12_sim.sh group learner test-results/p12-group-edit-01 "$learner"
    bash tools/run_tinydb_gpu_part12_sim.sh join learner test-results/p12-join-edit-01 "$learner"

This selects the learner files for every linked predecessor and GPU operation,
not a hidden .reference substitution. The C17 host objects and corresponding
CUDA C++17 .cu kernels actually compile, link and execute through the pinned
CPU-hosted GPGPU-Sim runtime if successful. Inspect source-before.sha256,
source.sha256, source-after.txt, source-attestation.txt, host-provenance.txt,
provenance.txt, CPU/compiler/ldd/configuration/simulator logs, named execution
and completion records. Reference and learner must independently match every
contract field. A startup banner, empty dispatch, CPU PASS, structurally
valid but wrong answer, timeout, missing launch or generic error is not an
actual functional simulator pass.

## 3. Maintainer fresh qualification of this exact export (still required)

On a fresh prepared qualification root, preserve the optional archive/outer
manifest and its exact release ID, core archive SHA, source-provenance.json
and qualification-preparation.json. Record host environment and pinned build
receipts. On a suitable host (not ordinary course CI), from that fresh root
run the original exact historical gate scripts, unchanged:

    bash tools/run_tinydb_gpu_sim.sh build
    bash tools/gpu-sim/phase0.sh
    bash tools/gpu-sim/part12.sh
    python3 tools/gpu-sim/artifact-budget.py

These use the default fresh evidence directory/build receipt. Their reference,
actual learner edit, starter and CUDA-only semantic negative controls must
reach the expected real independent result and named functional mode. For
Phase0 reference/edited 36 each, wrong lower-bound kernel 2; combined filter
reference regression36, grouped reference/edited42 each, wrong structurally
valid group sum3; join reference/edited8 each, omitted equality1. Require
actual named functional launch/execution/completion records and exact
before/container/after source identity; never accept a generic failure as a
negative. Record current actual job/head and independently inspect all raw
receipts. A historical source PASS is not a fresh package PASS. Do not put
this heavyweight workflow in ordinary CI or deploy on a prototype pass.
The original workflow files are historical/inactive recipes only.

No physical timing/throughput, browser WebGPU/WGSL device or actual hardware
claim follows from these functional checks. The actual browser-native editable
C host + WGSL feasibility objective remains separately unverified.
