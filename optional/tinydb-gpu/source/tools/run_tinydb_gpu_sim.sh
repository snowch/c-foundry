#!/usr/bin/env bash
# External, optional x86-64 Linux host path. No CUDA or Docker in the guest.
set -euo pipefail
export LC_ALL=C
ulimit -c 0
ulimit -f 65536 # cap single host evidence files at 64 MiB
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
image_name=c-foundry-tinydb-gpu-sim:cuda128-c3eeb6d
base_digest=sha256:1ae7da75d01d7b1317621c7a8f8b0f507a6e26182232f0ebfc38beb45ed3362d
sim_revision=c3eeb6d19016960ab66789efdd8a3200cc30222a
usage() {
  cat >&2 <<USAGE
Usage:
  bash tools/run_tinydb_gpu_sim.sh build [evidence-directory]
  bash tools/run_tinydb_gpu_sim.sh learner|reference [evidence-directory] [TinyDB-project-directory]
Build requires multi-GB disk space and network. Running requires the immutable
image ID in the build's image.id (override with TINYDB_GPU_BUILD_RECEIPT),
does not mount a GPU, and does not access the network. Every output directory
must be new. Stop concurrent source edits during capture.
USAGE
  exit 2
}
mode=${1:-}
[[ $mode == build || $mode == learner || $mode == reference ]] || usage
[[ $# -le 3 ]] || usage
[[ $(uname -s) == Linux && $(uname -m) == x86_64 ]] || { echo 'Requires x86-64 Linux' >&2; exit 2; }
out=${2:-"$root/test-results/tinydb-gpu-sim/$mode"}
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
if [[ $mode == build ]]; then
  [[ $# -le 2 ]] || usage
  {
    df -h "$root"
    docker system df
    sha256sum "$root/tools/gpu-sim/Dockerfile"
  } | tee "$out/build-inputs.txt"
  # Text Dockerfile on stdin, no checkout or unrelated files sent to daemon.
  timeout -k 10s 1800s docker build --platform linux/amd64 --progress=plain \
    --iidfile "$out/build-intermediate.id" -t "$image_name" - \
    < "$root/tools/gpu-sim/Dockerfile" 2>&1 | tee "$out/build.log"
  image_id=$(docker image inspect --format '{{.Id}}' "$image_name")
  [[ $image_id == "$(cat "$out/build-intermediate.id")" ]]
  verify_image "$image_id"
  printf '%s\n' "$image_id" > "$out/image.id"
  docker image inspect --format '{{.Id}} {{.Os}}/{{.Architecture}} base={{index .Config.Labels "org.c-foundry.gpu.base"}} sim={{index .Config.Labels "org.c-foundry.gpu.sim-revision"}}' "$image_id" \
    | tee "$out/image.txt"
else
  src=$(realpath "${3:-"$root/native/projects/tinydb"}")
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
  python3 "$root/tools/gpu-sim/snapshot.py" "$src" "$mode" "$work/source" > "$out/source-before.sha256"
  cp "$root/tools/gpu-sim/in-container.sh" "$work/in-container.sh"
  cp "$root/tools/gpu-sim/check-launch.sh" "$work/check-launch.sh"
  {
    printf 'local image id from build receipt: %s\n' "$image_id"
    sha256sum "$build_receipt"
    docker image inspect --format 'platform: {{.Os}}/{{.Architecture}} base={{index .Config.Labels "org.c-foundry.gpu.base"}} sim={{index .Config.Labels "org.c-foundry.gpu.sim-revision"}}' "$image_id"
    git -C "$root" rev-parse HEAD 2>/dev/null || true
    (cd "$work"; sha256sum in-container.sh check-launch.sh)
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
    --mount "type=bind,src=$out,dst=/evidence" \
    --entrypoint bash "$image_id" /run-tinydb.sh "$mode" \
    2>&1 | tee "$out/container.log" || status=$?
  # Verify the exact private source bytes again, even on a semantic failure.
  (cd "$work/source"; sha256sum -c "$out/source-before.sha256") | tee "$out/source-after.txt"
  cmp "$out/source-before.sha256" "$out/source.sha256"
  printf 'PASS: captured inputs match container inputs and post-run bytes\n' > "$out/source-attestation.txt"
  exit "$status"
fi
