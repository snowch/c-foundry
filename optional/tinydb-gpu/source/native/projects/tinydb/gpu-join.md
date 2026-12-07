# Optional GPU Part 12: bounded score equijoin

This follows the simulator-qualified F5 GPU selection/reduction checkpoint and
the original TinyDB F2 typed operator checkpoint. It is independent of ordinary
native, Web, and core tests. Finish those predecessors first. This exercise uses
their real table/column/selection APIs; it is not a second database, new query
grammar, physical performance experiment, or hash-join acceleration claim.

## Contract

* Each relation has at most 16 rows with positive unique IDs and score in
  0..100. IDs can overlap across relations; duplicate scores are expected.
* Apply the existing typed conjunctive selection on each initialized app, or
  supply two previously owned column snapshots. Match scores for exact equality.
* Emit all matches, at most 16 × 16 = 256 copied `DbJoinPair` values, sorted by
  ascending (left ID, right ID) as in F2. Insertion order is not output order.
* Invalid count, ID, score, duplicate ID within one side, spec or mode returns
  failure and leaves outputs unchanged. Both full tables are validated before
  their corresponding selections. Actual left/right F2 selection failures
  retain their exact `DbSelectStatus`; separate column validation failure
  reports SELECT_ARGUMENT with DB_INVALID. Neither the input snapshot nor
  initialized app changes. No borrowed references escape.
* CPU_C means portable C source (not a specific machine ISA). CUDA is explicit:
  no fallback. The CPU-only binary reports UNAVAILABLE for all valid CUDA
  requests including empty ones. A CUDA-built binary may complete empty
  products without calling the bridge, but nonempty work with zero matches
  still dispatches. Only a successful completed nonempty CUDA operation marks
  dispatched=true.

## Learner exercise

Edit **gpu-join.c** and **gpu-join-cuda.cu** at their two score predicates; do not
replace them wholesale with .reference. A left row owns a dedicated uint32 mask,
one bit per right row in sorted ID order. A GPU launch covers 32 threads for a
bounded maximum of 16 left rows, and excess threads return before memory
access. The host sorts copied snapshots, transfers only scalar score arrays,
and reconstructs IDs and scores in F2 order. No atomics, cross-thread barrier,
pair sorting on GPU, transferred host pointers, or schedule-dependent writes.
For a right count of 16, bit 15 is valid; every bit beyond right count must
be zero. Structural host validation rejects excess bits or false emitted
equalities; the independent direct pair oracle detects missing equalities too.
On bridge failure (including runtime cleanup), no output reaches the caller.

Run from the TinyDB directory, after completing predecessor learners:

```sh
./gpu-join-run-cpu.sh learner
SANITIZE=1 ./gpu-join-run-cpu.sh learner
./gpu-join-run-cpu.sh reference
```

The starter compiles but intentionally fails exact pair tests. Reference mode
uses reference files only for the implementation modules; learner mode uses
learner files only. CPU tests compare against independently enumerated pair
values (with qsort), actual F2 nested/merge/hash operations, and real
coordinator snapshots from two generations after destruction of the owner.
Tests exercise 0..16 by 0..16 shapes, unsorted IDs, ID overlap across sides,
duplicate scores, boundary scores, same-snapshot joining, full 256 pairs,
unequal scores, one-sided emptiness, malformed inputs, and output preservation.
The separate injected bridge test checks partial-write failure, unavailable,
unknown status, excess-tail masks, and false equality without claiming CUDA.

## Actual CUDA/simulator mode

Use the separately pinned Phase0 CUDA/GPGPU-Sim infrastructure when a
Part 12 runner explicitly supports this milestone. The existing Phase0 runner
is deliberately not repurposed here. A reviewed CUDA build must include the
exact requested mode's C implementations; compile C as C17 (not C++) and the
CUDA adapter as C++17. For example, with a pinned CUDA compiler and simulator
environment already configured, from a private evidence/build directory:

```bash
src=/absolute/path/to/native/projects/tinydb
impl="$src/.reference"  # or impl="$src" for edited learner, no mix
objs=()
for m in table column analytics query persistence pager index planner recovery app operators gpu-join; do
  cc -std=c17 -O2 -Wall -Wextra -Werror -pedantic -DDB_GPU_HAVE_CUDA \
     -DDB_COLUMN_FORCE_PORTABLE -I "$src" -c "$impl/$m.c" -o "$m.o"
  objs+=("$m.o")
done
cc -std=c17 -O2 -Wall -Wextra -Werror -pedantic -DDB_GPU_HAVE_CUDA \
   -DDB_COLUMN_FORCE_PORTABLE -I "$src" -c "$src/gpu-join-tests.c" -o gpu-join-tests.o
nvcc -std=c++17 -O2 --cudart shared -gencode arch=compute_70,code=compute_70 \
     -I "$src" "$impl/gpu-join-cuda.cu" "${objs[@]}" gpu-join-tests.o -o gpu-join-tests
PTX_SIM_MODE_FUNC=1 ./gpu-join-tests --require-cuda
```

The harness expects **eight** actual nonempty CUDA calls, matching eight
functional `join_masks` launches in simulator logs. The last success marker is
exactly:

```
PASS TinyDB GPU join exact pairs, independent oracle, real F2 oracle; dispatches=8
```

CPU-only success has dispatches=0, does not substitute for CUDA, and cannot
qualify this milestone. The injected bridge executable is never linked into the
CUDA build. Preserve source, toolchain/runtime, simulator config & mode
provenance, actual launch evidence and exact output; do not claim qualification
unless the pinned hosted GPGPU-Sim run succeeds. Parts of this exercise may be
prepared ahead, but final acceptance depends on actual F5 prerequisite and
independent review of this milestone.
