#!/usr/bin/env bash
# The pinned upstream libcuda/cuda_runtime_api.cc:1009 prints the launch
# and actual execution mode. A startup banner alone is insufficient.
set -euo pipefail
log=${1:?specify simulator log}
grep -Eq '^GPGPU-Sim PTX: cudaLaunch for 0x[^ ]+ \(mode=functional simulation\) on stream [0-9]+$' "$log"
if grep -E '^GPGPU-Sim PTX: cudaLaunch .*\(mode=performance simulation\)' "$log"; then
    echo 'Unexpected performance-mode kernel launch' >&2
    exit 1
fi
