#ifndef TINYDB_GPU_JOIN_DEVICE_H
#define TINYDB_GPU_JOIN_DEVICE_H
#include "gpu-device.h"

#ifdef __cplusplus
extern "C" {
#endif

/* Wire format: two bounded arrays of int32_t scores, and one uint32_t mask
 * per left row. Bit j denotes equality with right row j. No pointers,
 * structs, IDs or native C Boolean values are part of this wire format.
 * Both counts in 1..DB_GPU_MAX_ROWS. Score domain 0..100.
 * Writes exactly left_count masks on success; error preserves masks. */
DbGpuDeviceStatus db_gpu_cuda_join_masks(const int32_t *left, uint32_t left_count,
                                        const int32_t *right, uint32_t right_count,
                                        uint32_t *masks);

#ifdef __cplusplus
}
#endif
#endif
