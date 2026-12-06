#!/usr/bin/env bash
# Exact branch qualification: reuse the already-qualified Phase0 build once.
# Run prior filter regression, then both new milestones from actual reference
# and learner source, including meaningful independent-oracle negatives.
set -euo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
src="$root/native/projects/tinydb"
out="$root/test-results/tinydb-gpu-sim"
runner="$root/tools/run_tinydb_gpu_part12_sim.sh"
launch_checker="$root/tools/gpu-sim/part12-launch.sh"
source "$root/tools/gpu-sim/part12-case.sh"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$out"
# The unmodified previous runner and actual previous reference remain in use.
bash "$root/tools/run_tinydb_gpu_sim.sh" reference "$out/phase0-regression"
bash "$launch_checker" filter_batches 36 "$out/phase0-regression/simulator.log" \
  | tee "$out/phase0-regression/launch.txt"
attest() {
  cmp "$1/source-before.sha256" "$1/source.sha256"
  grep -Fx 'PASS: captured inputs match container inputs and post-run bytes' "$1/source-attestation.txt"
}
for kind in group join; do
  part12_case "$kind"
  result="$out/$kind"
  learner="$work/$kind"
  mkdir "$learner" "$result"
  # Previous milestones are complete; the new actual learner files remain
  # untouched for the first check. Never substitute the new reference files.
  cp "$src"/*.h "$src/$tests.c" "$src/$module.c" "$src/$cuda_source" "$learner/"
  for name in "${modules[@]}"; do
    if [[ $name != "$module" ]]; then cp "$src/.reference/$name.c" "$learner/$name.c"; fi
  done
  status=0
  bash "$runner" "$kind" learner "$result/starter" "$learner" || status=$?
  [[ $status == 1 ]]
  attest "$result/starter"
  grep -Eq "$starter_failure" "$result/starter/cpu.log"
  [[ ! -e "$result/starter/simulator.log" ]]
  echo "Expected $kind starter failure: exact CPU semantic oracle, before CUDA"

  bash "$runner" "$kind" reference "$result/reference"
  attest "$result/reference"
  # Solve actual starter placeholders using expressions distinct from the
  # reference, not by copying the solution files.
  python3 - "$kind" "$learner/$module.c" "$learner/$cuda_source" <<'PY'
from pathlib import Path
import sys
kind, host, cuda = sys.argv[1:]
if kind == "group":
    edits = [
        (host, "return DB_GPU_GROUP_LOW;",
         "return score <= 49u ? DB_GPU_GROUP_LOW : (score <= 79u ? DB_GPU_GROUP_MIDDLE : DB_GPU_GROUP_HIGH);"),
        (cuda, "uint32_t key = 0u;",
         "uint32_t key = score <= 49u ? 0u : (score <= 79u ? 1u : 2u);"),
    ]
elif kind == "join":
    edits = [
        (host, "if (false) masks[i]", "if (right->scores[j] == left->scores[i]) masks[i]"),
        (cuda, "if (false) mask", "if (right[j] == left[i]) mask"),
    ]
else:
    raise SystemExit("Unexpected kind")
for filename, before, after in edits:
    path = Path(filename)
    text = path.read_text()
    if text.count(before) != 1:
        raise SystemExit(f"Unexpected learner placeholder in {filename}")
    path.write_text(text.replace(before, after))
PY
  cp "$learner/$module.c" "$result/edited-host.txt"
  cp "$learner/$cuda_source" "$result/edited-positive.cu"
  bash "$runner" "$kind" learner "$result/edited-positive" "$learner"
  attest "$result/edited-positive"
  grep -Fx "$(sha256sum "$result/edited-host.txt" | awk -v f="$module.c" '{print $1 "  " f}')" "$result/edited-positive/source.sha256"
  grep -Fx "$(sha256sum "$result/edited-positive.cu" | awk -v f="$cuda_source" '{print $1 "  " f}')" "$result/edited-positive/source.sha256"

  # Wrong CUDA-only predicates that still satisfy structural validation:
  # group drops one from the conditional sum at score 79 when a member is
  # already present; first [50,79] group has wrong sum 128, still within
  # [2*50,2*79]. Join omits equal-score-zero pairs, a valid subset of pairs.
  # Both must reach the independent comparison, not generic runtime failure.
  python3 - "$kind" "$learner/$cuda_source" <<'PY_NEGATIVE'
from pathlib import Path
import sys
kind, filename = sys.argv[1:]
path = Path(filename)
text = path.read_text()
if kind == "group":
    before, after = "sum += score;", "sum += (members && score == 79u) ? score - 1u : score;"
elif kind == "join":
    before, after = "if (right[j] == left[i]) mask", "if (right[j] == left[i] && right[j] != 0) mask"
else:
    raise SystemExit("Unexpected kind")
if text.count(before) != 1:
    raise SystemExit("Positive CUDA edit changed")
path.write_text(text.replace(before, after))
PY_NEGATIVE
  cp "$learner/$cuda_source" "$result/edited-negative.cu"
  status=0
  bash "$runner" "$kind" learner "$result/edited-negative" "$learner" || status=$?
  [[ $status == 1 ]]
  attest "$result/edited-negative"
  grep -Fx "$(sha256sum "$result/edited-negative.cu" | awk -v f="$cuda_source" '{print $1 "  " f}')" "$result/edited-negative/source.sha256"
  # Exactly one changed compiler input, the learner's kernel translation unit.
  diff -u <(grep -Fv "  $cuda_source" "$result/edited-positive/source.sha256") \
    <(grep -Fv "  $cuda_source" "$result/edited-negative/source.sha256")
  if cmp -s "$result/edited-positive.cu" "$result/edited-negative.cu"; then
    echo 'FAIL: negative did not change CUDA source' >&2; exit 1
  fi
  grep -Fx "$cpu_pass" "$result/edited-negative/cpu.log"
  bash "$launch_checker" "$kernel" "$bad_launches" "$result/edited-negative/simulator.log" \
    | tee "$result/edited-negative/launch.txt"
  grep -Eq "$cuda_failure" "$result/edited-negative/simulator.log"
  if grep -Fx "$cuda_pass" "$result/edited-negative/simulator.log"; then
    echo 'FAIL: negative reported CUDA success' >&2; exit 1
  fi
  echo "PASS: $kind reference and actual learner edit; starter and CUDA-only semantic negative rejected"
done
echo 'PASS: Part12 functional simulator qualification including prior filter regression'
