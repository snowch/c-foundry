#ifndef TINYDB_GPU_DEVICE_H
#define TINYDB_GPU_DEVICE_H
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* Private C ABI shared by ISO C host and optional CUDA C++ translation unit.
 * Transfer arrays of fixed-width scalar words, not C structs, bools, size_t,
 * names, IDs or host pointers. Each logical batch uses five uint32_t words.
 * A batch is four rows in insertion order; absent/rejected lanes are zero
 * in the mask. For count=0, the host bypasses the device bridge. */
enum {
    DB_GPU_LANES = 4, DB_GPU_MAX_ROWS = 16,
    DB_GPU_MASK = 0, DB_GPU_COUNT, DB_GPU_SUM, DB_GPU_MIN, DB_GPU_MAX,
    DB_GPU_WORDS
};
typedef enum {
    DB_GPU_DEVICE_OK, DB_GPU_DEVICE_UNAVAILABLE, DB_GPU_DEVICE_FAILURE
} DbGpuDeviceStatus;

/* 1 <= count <= DB_GPU_MAX_ROWS; words has space for
 * ceil(count/4)*DB_GPU_WORDS. Inclusive 0..100 score range.
 * Bounded allocation, upload, launch, readback, cleanup; no output on error. */
DbGpuDeviceStatus db_gpu_cuda_batches(const int32_t *scores, uint32_t count,
                                      int32_t lo, int32_t hi, uint32_t *words);
#ifdef __cplusplus
}
#endif
#endif
