#ifndef TINYDB_GPU_GROUP_H
#define TINYDB_GPU_GROUP_H
#include "gpu.h"

#ifdef __cplusplus
extern "C" {
#endif

enum {
    DB_GPU_GROUP_LOW = 0, DB_GPU_GROUP_MIDDLE, DB_GPU_GROUP_HIGH,
    DB_GPU_GROUP_BANDS
};
typedef struct {
    size_t count;
    size_t indices[DB_CAPACITY];
    int ids[DB_CAPACITY];
    unsigned sum, min, max;
    bool has_rows;
} DbGpuGroup;
typedef struct {
    DbGpuGroup bands[DB_GPU_GROUP_BANDS];
    DbGpuBackend backend;
    bool dispatched;
} DbGpuGroupResult;

/* Group every row of an immutable, owned column snapshot by fixed score band:
 * LOW inclusive [0,49], MIDDLE inclusive [50,79], HIGH inclusive [80,100].
 * Fixed band order; members retain original snapshot indices and IDs in
 * insertion order within each band. Empty groups and unused member slots
 * are all zero; has_rows distinguishes absent rows from a real score of 0.
 * Maximum total count=16, total sum=1600. No SQL GROUP BY or arbitrary keys.
 *
 * Nonnull inputs/outputs have valid, separate storage. Invalid count, ID,
 * duplicate ID, score, or backend: INVALID, no publication. CPU_C is scalar
 * C source, not an instruction-level claim. CUDA never silently falls back:
 * CPU-only builds return UNAVAILABLE even for empty snapshots. CUDA-enabled
 * builds do not launch for an empty snapshot, and dispatched is false.
 * Nonempty CUDA requests report UNAVAILABLE when no device is available,
 * FAILURE on other failures; both leave output unchanged. dispatched is true
 * only on successful nonempty CUDA work. No input is modified. */
DbGpuStatus db_gpu_group(const DbColumnSnapshot *snapshot, DbGpuBackend backend,
                         DbGpuGroupResult *out);
/* Copy the initialized app's actual logical table, then group it. */
DbGpuStatus db_app_gpu_group(const DbApp *app, DbGpuBackend backend,
                             DbGpuGroupResult *out);

#ifdef __cplusplus
}
#endif
#endif
