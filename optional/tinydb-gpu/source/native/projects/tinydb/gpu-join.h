#ifndef TINYDB_GPU_JOIN_H
#define TINYDB_GPU_JOIN_H
#include "gpu.h"
#include "operators.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
    DbJoinPair pairs[DB_JOIN_CAPACITY]; /* ascending (left_id,right_id) */
    size_t count, left_count, right_count;
    DbGpuBackend backend;
    bool dispatched; /* true only after completed, nonempty CUDA work */
} DbGpuJoinResult;

typedef enum {
    GPU_JOIN_DONE, GPU_JOIN_ARGUMENT, GPU_JOIN_LEFT, GPU_JOIN_RIGHT, GPU_JOIN_COMPUTE
} DbGpuJoinPhase;
typedef struct {
    DbGpuJoinPhase phase;
    DbGpuStatus status;
    DbSelectStatus selection; /* meaningful only for LEFT/RIGHT */
} DbGpuJoinStatus;

/* Equijoin two owned TinyDB column snapshots on score, preserving every
 * matching pair, including repeated scores and overlapping IDs across sides.
 * IDs must be positive and unique within each side, scores in 0..100,
 * counts <= DB_CAPACITY. Output has capacity DB_CAPACITY^2 and owns values.
 * Inputs are unchanged; all nonnull objects have valid separate storage,
 * except left and right may refer to the same immutable snapshot.
 * Every failure preserves out. CPU_C is portable C; CUDA is explicit and
 * never falls back. Without CUDA support, UNAVAILABLE even for empty inputs.
 * A CUDA-capable build completes an empty Cartesian product on the host,
 * without device acquisition or a dispatch claim. A nonempty product with
 * no matching pairs still requires a real CUDA dispatch. */
DbGpuStatus db_gpu_join(const DbColumnSnapshot *left,
                        const DbColumnSnapshot *right,
                        DbGpuBackend backend, DbGpuJoinResult *out);

/* Existing typed F2 selection on both real initialized apps, then join.
 * The complete tables are validated by the column snapshot mechanism.
 * Selection status is retained on LEFT/RIGHT failure; other errors map to
 * ARGUMENT or COMPUTE. Output is never borrowed, and neither app changes.
 * No concurrent mutation of either app; same immutable app is allowed. */
DbGpuJoinStatus db_app_gpu_join(const DbApp *left, const DbSelectSpec *left_spec,
                               const DbApp *right, const DbSelectSpec *right_spec,
                               DbGpuBackend backend, DbGpuJoinResult *out);
#ifdef __cplusplus
}
#endif
#endif
