#!/usr/bin/env bash
# Match the actual pinned upstream launch + named execution + completion
# records, not the config banner or a host dispatch label. The earlier
# qualified checker also rejects any performance-mode launch.
set -euo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
kernel=${1:?named kernel}
expected=${2:?expected launches}
log=${3:?simulator log}
case "$kernel" in
  filter_batches|group_batches|join_masks) ;;
  *) exit 2 ;;
esac
[[ $expected =~ ^[1-9][0-9]*$ ]]
bash "$root/check-launch.sh" "$log"
count() {
  grep -Ec "$1" "$log" || true
}
launches=$(count '^GPGPU-Sim PTX: cudaLaunch for 0x[^ ]+ \(mode=functional simulation\) on stream [0-9]+$')
all_executions=$(count '^GPGPU-Sim: Performing Functional Simulation, executing kernel ')
named=$(count "^GPGPU-Sim: Performing Functional Simulation, executing kernel [A-Za-z0-9_]*${kernel}[A-Za-z0-9_]*[.]{3}$")
done=$(count '^GPGPU-Sim: Done functional simulation \([0-9]+ instructions simulated\)[.]$')
printf 'Functional launch receipt %s: launches=%s named=%s all=%s completed=%s expected=%s\n' \
  "$kernel" "$launches" "$named" "$all_executions" "$done" "$expected"
[[ $launches == "$expected" && $named == "$expected" && $all_executions == "$expected" && $done == "$expected" ]]
