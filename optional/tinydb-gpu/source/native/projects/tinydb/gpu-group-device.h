#ifndef TINYDB_GPU_GROUP_DEVICE_H
#define TINYDB_GPU_GROUP_DEVICE_H
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* Private C ABI; no host structs, pointers in data, IDs or names transferred.
 * Each tuple (logical four-row batch, score band) owns a distinct
 * five-word partial; flatten in batch-major, band-minor order.
 * Three bands indexed 0=[0,49], 1=[50,79], 2=[80,100].
 * Mask bits refer to original lanes; absent tail lanes are always zero.
 * Empty partials contain all-zero words. */
enum {
    DB_GROUP_DEVICE_LANES = 4, DB_GROUP_DEVICE_MAX_ROWS = 16,
    DB_GROUP_DEVICE_BANDS = 3,
    DB_GROUP_DEVICE_MASK = 0, DB_GROUP_DEVICE_COUNT, DB_GROUP_DEVICE_SUM,
    DB_GROUP_DEVICE_MIN, DB_GROUP_DEVICE_MAX, DB_GROUP_DEVICE_WORDS
};
typedef enum {
    DB_GROUP_DEVICE_OK, DB_GROUP_DEVICE_UNAVAILABLE, DB_GROUP_DEVICE_FAILURE
} DbGpuGroupDeviceStatus;

/* 1 <= count <= 16, each score in 0..100, separate valid arrays.
 * words has ceil(count/4)*3*5 uint32_t slots. Bounded upload, launch, readback
 * and cleanup; do not publish output on any error. */
DbGpuGroupDeviceStatus db_gpu_cuda_group_batches(const int32_t *scores,
                                                uint32_t count, uint32_t *words);
#ifdef __cplusplus
}
#endif
#endif
