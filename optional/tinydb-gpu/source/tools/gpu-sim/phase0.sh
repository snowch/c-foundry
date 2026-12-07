#!/usr/bin/env bash
# Phase 0: untouched GPU learner starter, unmodified reference, a solved
# learner edit, and a wrong CUDA-only edit. No checkout files are rewritten.
set -euo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
src="$root/native/projects/tinydb"
out="$root/test-results/tinydb-gpu-sim"
runner="$root/tools/run_tinydb_gpu_sim.sh"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$out" "$work/learner"
# Prior TinyDB milestones are complete; preserve the actual new GPU starter.
cp "$src"/*.h "$src/gpu-tests.c" "$src/gpu.c" "$src/gpu-cuda.cu" "$work/learner/"
for name in table.c column.c analytics.c; do
  cp "$src/.reference/$name" "$work/learner/$name"
done
oracle_failure='^FAIL TinyDB optional GPU milestone:[0-9]+: compare\(&result.analytics, &want\)$'
if bash "$runner" learner "$out/starter" "$work/learner"; then
  echo 'FAIL: unfinished learner GPU starter was accepted' >&2
  exit 1
fi
cmp "$out/starter/source-before.sha256" "$out/starter/source.sha256"
grep -Fx 'PASS: captured inputs match container inputs and post-run bytes' "$out/starter/source-attestation.txt"
grep -Eq "$oracle_failure" "$out/starter/cpu.log"
[[ ! -e "$out/starter/simulator.log" ]]
echo 'Expected starter failure: actual CPU oracle comparison, before CUDA launch'

bash "$runner" reference "$out/reference"
# Solve the actual learner's two predicate TODOs. An equivalent CUDA
# expression demonstrates compiling edited learner code, not running reference.
python3 - "$work/learner/gpu.c" "$work/learner/gpu-cuda.cu" <<'PY'
from pathlib import Path
import sys
for filename, before, after in (
    (sys.argv[1], "if (0) {", "if (lo <= score && score <= hi) {"),
    (sys.argv[2], "if (false) {", "if (!(score < lo || score > hi)) {"),
):
    source = Path(filename)
    text = source.read_text()
    assert text.count(before) == 1, "learner TODO changed"
    source.write_text(text.replace(before, after))
PY
cp "$work/learner/gpu-cuda.cu" "$out/edited-positive.cu"
cp "$work/learner/gpu.c" "$out/edited-host.txt"
bash "$runner" learner "$out/edited-positive" "$work/learner"
# Narrowly wrong CUDA-only boundary edit. Require actual functional launch
# and the result comparison assertion, not a compile/runtime failure.
python3 - "$work/learner/gpu-cuda.cu" <<'PY_NEGATIVE'
from pathlib import Path
import sys
source = Path(sys.argv[1])
text = source.read_text()
before = "if (!(score < lo || score > hi))"
after = "if (lo < score && score <= hi)"
assert text.count(before) == 1, "edited predicate changed"
source.write_text(text.replace(before, after))
PY_NEGATIVE
cp "$work/learner/gpu-cuda.cu" "$out/edited-negative.cu"
if bash "$runner" learner "$out/edited-negative" "$work/learner"; then
  echo 'FAIL: wrong CUDA boundary edit was accepted' >&2
  exit 1
fi
cmp "$out/edited-negative/source-before.sha256" "$out/edited-negative/source.sha256"
grep -Fx 'PASS: captured inputs match container inputs and post-run bytes' "$out/edited-negative/source-attestation.txt"
# All compiler input digests except gpu-cuda.cu must match the accepted case.
diff -u <(grep -v '  gpu-cuda[.]cu$' "$out/edited-positive/source.sha256") \
  <(grep -v '  gpu-cuda[.]cu$' "$out/edited-negative/source.sha256")
grep -Fx 'PASS TinyDB optional GPU milestone: CPU + explicit unavailable' \
  "$out/edited-negative/cpu.log"
bash "$root/tools/gpu-sim/check-launch.sh" "$out/edited-negative/simulator.log"
grep -Eq "$oracle_failure" "$out/edited-negative/simulator.log"
echo 'PASS: starter and wrong-CUDA-only edit rejected by semantic oracle; reference and solved learner edit accepted'
