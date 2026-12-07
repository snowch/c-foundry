#!/usr/bin/env bash
# Invoked by run_tinydb_gpu_sim.sh in the pinned container. The source mount is
# read-only; only evidence and temporary build files go to the output mount.
set -eo pipefail
ulimit -c 0
ulimit -f 32768 # 32 MiB per generated file, including logs
mode=${1:?Expected learner or reference}
source_dir=/tinydb
out=/evidence
sim=/opt/gpgpu-sim
case "$mode" in
  learner) implementation=$source_dir ;;
  reference) implementation=$source_dir/.reference ;;
  *) echo "Unknown source mode: $mode" >&2; exit 2 ;;
esac
[[ $(uname -m) == x86_64 ]] || { echo 'Requires x86-64 Linux' >&2; exit 2; }
[[ -d $implementation && -d $out ]] || exit 2
# Source the generated environment before enabling nounset; the upstream setup
# script reads initially unset environment variables.
cd "$sim"
source "$sim/setup" > "$out/setup.log" 2>&1
set -u
{
  printf 'source mode: %s\n' "$mode"
  printf 'requested simulator mode: PTX functional (not physical performance)\n'
  printf 'architecture: '; uname -m
  printf 'simulator revision: '; git -c safe.directory="$sim" -C "$sim" rev-parse HEAD
  printf 'CUDA toolchain:\n'; nvcc --version
  printf 'C toolchain:\n'; cc --version
} | tee "$out/provenance.txt"
[[ $(git -c safe.directory="$sim" -C "$sim" rev-parse HEAD) == c3eeb6d19016960ab66789efdd8a3200cc30222a ]]
grep -Eq 'release 12[.]8,' "$out/provenance.txt"
# Preserve digests of the compiler inputs, including the common headers, using
# paths relative to the exact mounted TinyDB project.
modules=(table column analytics gpu)
(
  cd "$source_dir"
  prefix=${implementation#"$source_dir"}
  prefix=${prefix#/}
  [[ -z $prefix ]] || prefix+=/
  inputs=(gpu-tests.c *.h)
  for name in "${modules[@]}"; do inputs+=("${prefix}$name.c"); done
  inputs+=("${prefix}gpu-cuda.cu")
  sha256sum "${inputs[@]}"
) | tee "$out/source.sha256"

mkdir "$out/cpu" "$out/cuda"
# Log the actual argv (shell-escaped), then compile/run independently. All C
# translation units stay C17; only the CUDA translation unit is C++/CUDA.
record() {
  printf '+ '; printf '%q ' "$@"; printf '\n'
  "$@"
}
build_cpu() {
  local sources=() name
  for name in "${modules[@]}"; do sources+=("$implementation/$name.c"); done
  record timeout -k 10s 120s cc -std=c17 -O2 -Wall -Wextra -Werror -DDB_COLUMN_FORCE_PORTABLE \
    -I "$source_dir" "${sources[@]}" "$source_dir/gpu-tests.c" -o ./gpu-tests
  record timeout -k 10s 180s ./gpu-tests --expect-unavailable
}
(
  cd "$out/cpu"
  build_cpu
) 2>&1 | tee "$out/cpu.log"
grep -Fx 'PASS TinyDB optional GPU milestone: CPU + explicit unavailable' "$out/cpu.log"

build_cuda() {
  local objects=() name
  for name in "${modules[@]}" gpu-tests; do
    local input="$implementation/$name.c"
    [[ $name != gpu-tests ]] || input="$source_dir/gpu-tests.c"
    record timeout -k 10s 120s cc -std=c17 -O2 -Wall -Wextra -Werror -DDB_GPU_HAVE_CUDA \
      -DDB_COLUMN_FORCE_PORTABLE -I "$source_dir" -c "$input" -o "./$name.o"
    objects+=("./$name.o")
  done
  record timeout -k 10s 180s nvcc -std=c++17 -O2 --cudart shared -gencode arch=compute_70,code=compute_70 \
    -I "$source_dir" "$implementation/gpu-cuda.cu" "${objects[@]}" -o ./gpu-tests
}
(
  cd "$out/cuda"
  build_cuda
) 2>&1 | tee "$out/cuda-build.log"
cd "$out/cuda"
ldd ./gpu-tests | tee "$out/ldd.txt"
runtime=$(awk '/libcudart[.]so/{print $3}' "$out/ldd.txt")
if [[ -z $runtime ]] || [[ $(readlink -f "$runtime") != "$sim"/lib/* ]]; then
  echo 'CUDA runtime is not the pinned GPGPU-Sim runtime' >&2
  exit 1
fi
cp "$sim"/configs/tested-cfgs/SM7_QV100/* .
sha256sum ./*.config ./*.icnt ./*.xml | tee "$out/config.sha256"
# No real accelerator is exposed and functional mode is explicitly selected.
# Preserve the simulator stdout even on failure (including timeout).
record env PTX_SIM_MODE_FUNC=1 timeout -k 10s 180s ./gpu-tests --require-cuda \
  2>&1 | tee "$out/simulator.log"
bash /check-launch.sh "$out/simulator.log"
grep -Fx 'PASS TinyDB optional GPU milestone: CPU + CUDA' "$out/simulator.log"
