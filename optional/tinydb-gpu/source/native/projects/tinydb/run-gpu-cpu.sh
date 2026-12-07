#!/bin/sh
# Optional host-only native exercise; no CUDA/toolchain dependencies.
set -eu
case "${1:-learner}" in
    learner) source_dir=. ;;
    reference) source_dir=.reference ;;
    *) echo 'Usage: run-gpu-cpu.sh [learner|reference]' >&2; exit 2 ;;
esac
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT HUP INT TERM
case "${SANITIZE:-0}" in
    0) san= ;;
    1) san='-fsanitize=address,undefined -fno-omit-frame-pointer' ;;
    *) echo 'SANITIZE must be 0 or 1' >&2; exit 2 ;;
esac
cc=${CC:-cc}
# Intentional field splitting of san (controlled above). All prior modules
# come from the chosen source tree, not from copied .reference files in
# learner mode. No binary substitutions, no existing project target changes.
set -- "$source_dir/table.c" "$source_dir/column.c" "$source_dir/analytics.c" "$source_dir/gpu.c"
"$cc" -std=c17 -Wall -Wextra -Werror -pedantic -O2 $san -I . \
    -DDB_COLUMN_FORCE_PORTABLE "$@" gpu-tests.c -o "$work/gpu-tests"
"$work/gpu-tests" --expect-unavailable
"$cc" -std=c17 -Wall -Wextra -Werror -pedantic -O2 $san -I . \
    -DDB_COLUMN_FORCE_PORTABLE -DDB_GPU_HAVE_CUDA "$@" gpu-device-tests.c -o "$work/device-faults"
"$work/device-faults"
"$cc" -std=c17 -Wall -Wextra -Werror -pedantic -O2 $san -I . -pthread \
    -DDB_COLUMN_FORCE_PORTABLE "$@" \
    "$source_dir/query.c" "$source_dir/persistence.c" "$source_dir/pager.c" \
    "$source_dir/index.c" "$source_dir/planner.c" "$source_dir/recovery.c" \
    "$source_dir/app.c" "$source_dir/operators.c" "$source_dir/transaction.c" \
    "$source_dir/coordinator.c" gpu-owner-tests.c -o "$work/gpu-owner-tests"
"$work/gpu-owner-tests"
