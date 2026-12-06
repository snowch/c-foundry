# Shared contract for the Part12 simulator host, container, and acceptance
# script. Only the two named course workloads are admitted.
part12_case() {
  case "$1" in
    group)
      modules=(table column analytics gpu-group)
      cuda_macro=DB_GPU_GROUP_HAVE_CUDA
      cpu_pass='PASS TinyDB grouped GPU: CPU + explicit unavailable'
      cuda_pass='PASS TinyDB grouped GPU: CPU + CUDA'
      kernel=group_batches
      launches=42 # 16 nonempty prefixes + 3 extrema + 21 patterns + 2 snapshots
      bad_launches=3 # at n=3, 50+79 conditional sum mutation
      starter_failure='^GROUP FAIL:[0-9]+: got->count == want->count$'
      cuda_failure='^GROUP FAIL:[0-9]+: got->sum == want->sum && got->min == want->min && got->max == want->max$'
      ;;
    join)
      modules=(table column analytics query persistence pager index planner recovery app operators gpu-join)
      cuda_macro=DB_GPU_HAVE_CUDA
      cpu_pass='PASS TinyDB GPU join exact pairs, independent oracle, real F2 oracle; dispatches=0'
      cuda_pass='PASS TinyDB GPU join exact pairs, independent oracle, real F2 oracle; dispatches=8'
      kernel=join_masks
      launches=8
      bad_launches=1 # first nonempty pair has equal score 0
      starter_failure='^JOIN FAIL:[0-9]+: got->count == want->count && got->left_count == want->left_count && got->right_count == want->right_count$'
      cuda_failure=$starter_failure
      ;;
    *) echo 'Expected group or join' >&2; return 2 ;;
  esac
  module="gpu-$1"
  tests="$module-tests"
  cuda_source="$module-cuda.cu"
}
