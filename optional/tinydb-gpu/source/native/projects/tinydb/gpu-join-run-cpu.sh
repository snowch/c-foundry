#!/bin/sh
# Optional host-only exercise; no runtime or CUDA dependency, no file mutation.
set -eu
case "${1:-learner}" in
    learner) source_dir=. ;;
    reference) source_dir=.reference ;;
    *) echo 'Usage: gpu-join-run-cpu.sh [learner|reference]' >&2; exit 2 ;;
esac
case "${SANITIZE:-0}" in
    0) san= ;;
    1) san='-fsanitize=address,undefined -fno-omit-frame-pointer' ;;
    *) echo 'SANITIZE must be 0 or 1' >&2; exit 2 ;;
esac
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT HUP INT TERM
cd "$(dirname "$0")"
cc=${CC:-cc}
# All predecessor modules from requested source tree, no hidden reference
# substitution. Intentional controlled splitting of sanitizer options.
set -- "$source_dir/table.c" "$source_dir/column.c" "$source_dir/analytics.c" \
    "$source_dir/query.c" "$source_dir/persistence.c" "$source_dir/pager.c" \
    "$source_dir/index.c" "$source_dir/planner.c" "$source_dir/recovery.c" \
    "$source_dir/app.c" "$source_dir/operators.c" "$source_dir/gpu-join.c"
"$cc" -std=c17 -Wall -Wextra -Werror -pedantic -O2 $san -I . \
    -DDB_COLUMN_FORCE_PORTABLE "$@" gpu-join-tests.c -o "$work/join"
"$work/join" --expect-unavailable
"$cc" -std=c17 -Wall -Wextra -Werror -pedantic -O2 $san -I . \
    -DDB_COLUMN_FORCE_PORTABLE -DDB_GPU_HAVE_CUDA "$@" gpu-join-device-tests.c -o "$work/faults"
"$work/faults"
"$cc" -std=c17 -Wall -Wextra -Werror -pedantic -O2 $san -I . -pthread \
    -DDB_COLUMN_FORCE_PORTABLE "$@" "$source_dir/transaction.c" \
    "$source_dir/coordinator.c" gpu-join-owner-tests.c -o "$work/owner"
"$work/owner"
