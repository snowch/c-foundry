#!/bin/sh
# Host-only native grouped GPU exercise. No CUDA or substitute device runtime.
set -eu
case "${1:-learner}" in
    learner) source_dir=. ;;
    reference) source_dir=.reference ;;
    *) echo 'Usage: gpu-group-run.sh [learner|reference]' >&2; exit 2 ;;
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
# Selected source mode applies to every dependency; no reference substitutions
# in learner mode. Intentional field splitting for fixed san options.
set -- "$source_dir/table.c" "$source_dir/column.c" "$source_dir/analytics.c" "$source_dir/gpu-group.c"
"$cc" -std=c17 -Wall -Wextra -Werror -pedantic -O2 $san -I . \
    -DDB_COLUMN_FORCE_PORTABLE "$@" gpu-group-tests.c -o "$work/group-tests"
"$work/group-tests" --expect-unavailable
"$cc" -std=c17 -Wall -Wextra -Werror -pedantic -O2 $san -I . \
    -DDB_COLUMN_FORCE_PORTABLE -DDB_GPU_GROUP_HAVE_CUDA "$@" gpu-group-device-tests.c \
    -o "$work/group-faults"
"$work/group-faults"
"$cc" -std=c17 -Wall -Wextra -Werror -pedantic -O2 $san -I . -pthread \
    -DDB_COLUMN_FORCE_PORTABLE "$@" \
    "$source_dir/query.c" "$source_dir/persistence.c" "$source_dir/pager.c" \
    "$source_dir/index.c" "$source_dir/planner.c" "$source_dir/recovery.c" \
    "$source_dir/app.c" "$source_dir/operators.c" "$source_dir/transaction.c" \
    "$source_dir/coordinator.c" gpu-group-owner-tests.c -o "$work/group-owner"
"$work/group-owner"
