#!/usr/bin/env bash
# Optional external Part12 run; build only with the qualified Phase0 builder.
# Adapted from the qualified run_tinydb_gpu_sim.sh host implementation.
set -euo pipefail
export LC_ALL=C
ulimit -c 0
ulimit -f 65536 # cap single host evidence files at 64 MiB
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
base_digest=sha256:1ae7da75d01d7b1317621c7a8f8b0f507a6e26182232f0ebfc38beb45ed3362d
sim_revision=c3eeb6d19016960ab66789efdd8a3200cc30222a
usage() {
  cat >&2 <<USAGE
Usage:
  bash tools/run_tinydb_gpu_sim.sh build
  bash tools/run_tinydb_gpu_part12_sim.sh group|join learner|reference evidence-directory [TinyDB-project-directory]
Requires the immutable image ID in the qualified build's image.id (override
with TINYDB_GPU_BUILD_RECEIPT). No GPU mount or network use during execution.
Every output directory must be new. Stop concurrent edits during capture.
USAGE
  exit 2
}
kind=${1:-}; mode=${2:-}
[[ $kind == group || $kind == join ]] || usage
[[ $mode == learner || $mode == reference ]] || usage
[[ $# -ge 3 && $# -le 4 ]] || usage
[[ $(uname -s) == Linux && $(uname -m) == x86_64 ]] || { echo 'Requires x86-64 Linux' >&2; exit 2; }
# The same case contract is copied into the read-only container.
source "$root/tools/gpu-sim/part12-case.sh"
part12_case "$kind"
out=$3
mkdir -p "$(dirname "$out")"
mkdir "$out" || { echo "Evidence directory must be new: $out" >&2; exit 2; }
out=$(realpath "$out")
verify_image() {
  [[ $1 =~ ^sha256:[0-9a-f]{64}$ ]]
  [[ $(docker image inspect --format '{{.Id}}' "$1") == "$1" ]]
  [[ $(docker image inspect --format '{{.Os}}/{{.Architecture}}' "$1") == linux/amd64 ]]
  [[ $(docker image inspect --format '{{index .Config.Labels "org.c-foundry.gpu.base"}}' "$1") == "$base_digest" ]]
  [[ $(docker image inspect --format '{{index .Config.Labels "org.c-foundry.gpu.sim-revision"}}' "$1") == "$sim_revision" ]]
}
src=$(realpath "${4:-"$root/native/projects/tinydb"}")
build_receipt=${TINYDB_GPU_BUILD_RECEIPT:-"$root/test-results/tinydb-gpu-sim/build/image.id"}
image_id=$(cat "$build_receipt")
verify_image "$image_id"
work=$(mktemp -d)
cleanup() {
  # Remove only the container belonging to this invocation, if still alive
  # after interruption. No pruning or unrelated image deletion.
  if [[ -s $work/container.id ]]; then
    docker rm -f "$(cat "$work/container.id")" >/dev/null 2>&1 || true
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT
mkdir "$work/source"
python3 "$root/tools/gpu-sim/part12-snapshot.py" "$src" "$mode" "$work/source" "$kind" "${modules[@]}" > "$out/source-before.sha256"
cp "$root/tools/gpu-sim/part12-in-container.sh" "$work/in-container.sh"
cp "$root/tools/gpu-sim/part12-case.sh" "$work/part12-case.sh"
cp "$root/tools/gpu-sim/part12-launch.sh" "$work/part12-launch.sh"
cp "$root/tools/gpu-sim/check-launch.sh" "$work/check-launch.sh"
{
  printf 'local image id from build receipt: %s\n' "$image_id"
  sha256sum "$build_receipt"
  docker image inspect --format 'platform: {{.Os}}/{{.Architecture}} base={{index .Config.Labels "org.c-foundry.gpu.base"}} sim={{index .Config.Labels "org.c-foundry.gpu.sim-revision"}}' "$image_id"
  git -C "$root" rev-parse HEAD 2>/dev/null || true
  (cd "$work"; sha256sum in-container.sh check-launch.sh part12-case.sh part12-launch.sh)
} | tee "$out/host-provenance.txt"
# Exact immutable image identity, no --gpus, no credentials, no host socket,
# no capabilities, private read-only snapshot and scripts, writable evidence.
status=0
timeout -k 10s 1200s docker run --rm --pull=never --platform linux/amd64 --network none \
  --cidfile "$work/container.id" --cpus 2 --memory 6g --memory-swap 6g --pids-limit 512 \
  --cap-drop ALL --security-opt no-new-privileges \
  --user "$(id -u):$(id -g)" --env HOME=/tmp --env NVIDIA_VISIBLE_DEVICES=void --env LC_ALL=C \
  --mount "type=bind,src=$work/source,dst=/tinydb,readonly" \
  --mount "type=bind,src=$work/in-container.sh,dst=/run-tinydb.sh,readonly" \
  --mount "type=bind,src=$work/check-launch.sh,dst=/check-launch.sh,readonly" \
  --mount "type=bind,src=$work/part12-case.sh,dst=/part12-case.sh,readonly" \
  --mount "type=bind,src=$work/part12-launch.sh,dst=/part12-launch.sh,readonly" \
  --mount "type=bind,src=$out,dst=/evidence" \
  --entrypoint bash "$image_id" /run-tinydb.sh "$kind" "$mode" \
  2>&1 | tee "$out/container.log" || status=$?
# Verify the exact private source bytes again, even on a semantic failure.
(cd "$work/source"; sha256sum -c "$out/source-before.sha256") | tee "$out/source-after.txt"
cmp "$out/source-before.sha256" "$out/source.sha256"
printf 'PASS: captured inputs match container inputs and post-run bytes\n' > "$out/source-attestation.txt"
exit "$status"
