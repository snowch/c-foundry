// Optional CUDA C++; no portability or performance representation.
#include "gpu-join-device.h"
#include <cuda_runtime.h>
#include <cstring>

enum { CUDA_THREADS = 32 };
__global__ static void join_masks(const int32_t *left, uint32_t left_count,
                                  const int32_t *right, uint32_t right_count,
                                  uint32_t *masks) {
    uint32_t i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i >= left_count) return; // inactive threads touch no input/output
    uint32_t mask = 0;
    for (uint32_t j = 0; j < right_count; ++j) {
        // TODO: compare the two score values before setting the right-row bit.
        (void)left; (void)right;
        if (false) mask |= 1u << j;
    }
    masks[i] = mask; // exactly one owner per mask; no atomics or global order
}
extern "C" DbGpuDeviceStatus db_gpu_cuda_join_masks(
    const int32_t *left, uint32_t left_count,
    const int32_t *right, uint32_t right_count, uint32_t *masks) {
    if (!left || !right || !masks || left_count == 0 || right_count == 0 ||
        left_count > DB_GPU_MAX_ROWS || right_count > DB_GPU_MAX_ROWS)
        return DB_GPU_DEVICE_FAILURE;
    for (uint32_t i = 0; i < left_count; ++i)
        if (left[i] < 0 || left[i] > 100) return DB_GPU_DEVICE_FAILURE;
    for (uint32_t i = 0; i < right_count; ++i)
        if (right[i] < 0 || right[i] > 100) return DB_GPU_DEVICE_FAILURE;
    size_t left_bytes = left_count * sizeof(*left);
    size_t right_bytes = right_count * sizeof(*right);
    size_t out_bytes = left_count * sizeof(*masks);
    uint32_t temp[DB_GPU_MAX_ROWS] = {};
    int32_t *dev_left = nullptr, *dev_right = nullptr;
    uint32_t *dev_masks = nullptr;
    int devices = 0;
    cudaError_t status = cudaGetDeviceCount(&devices);
    if (status == cudaErrorNoDevice || status == cudaErrorInsufficientDriver ||
        (status == cudaSuccess && devices == 0)) return DB_GPU_DEVICE_UNAVAILABLE;
    if (status != cudaSuccess) return DB_GPU_DEVICE_FAILURE;
    status = cudaMalloc(reinterpret_cast<void **>(&dev_left), left_bytes);
    if (status == cudaSuccess)
        status = cudaMalloc(reinterpret_cast<void **>(&dev_right), right_bytes);
    if (status == cudaSuccess)
        status = cudaMalloc(reinterpret_cast<void **>(&dev_masks), out_bytes);
    if (status == cudaSuccess)
        status = cudaMemcpy(dev_left, left, left_bytes, cudaMemcpyHostToDevice);
    if (status == cudaSuccess)
        status = cudaMemcpy(dev_right, right, right_bytes, cudaMemcpyHostToDevice);
    if (status == cudaSuccess) {
        (void)cudaGetLastError();
        join_masks<<<(left_count + CUDA_THREADS - 1u) / CUDA_THREADS, CUDA_THREADS>>>(
            dev_left, left_count, dev_right, right_count, dev_masks);
        status = cudaGetLastError();
    }
    if (status == cudaSuccess) status = cudaDeviceSynchronize();
    if (status == cudaSuccess)
        status = cudaMemcpy(temp, dev_masks, out_bytes, cudaMemcpyDeviceToHost);
    // Attempt every corresponding free even after partial failure; preserve
    // first error, and publish nothing unless all cleanup succeeds as well.
    if (dev_masks) {
        cudaError_t cleanup = cudaFree(dev_masks);
        if (status == cudaSuccess) status = cleanup;
    }
    if (dev_right) {
        cudaError_t cleanup = cudaFree(dev_right);
        if (status == cudaSuccess) status = cleanup;
    }
    if (dev_left) {
        cudaError_t cleanup = cudaFree(dev_left);
        if (status == cudaSuccess) status = cleanup;
    }
    if (status != cudaSuccess) return DB_GPU_DEVICE_FAILURE;
    std::memcpy(masks, temp, out_bytes);
    return DB_GPU_DEVICE_OK;
}
