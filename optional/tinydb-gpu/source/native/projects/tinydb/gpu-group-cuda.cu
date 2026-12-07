// Optional CUDA C++ translation unit; independent per-(batch, band) partials.
#include "gpu-group-device.h"
#include <cuda_runtime.h>
#include <cstring>

enum { CUDA_THREADS = 32 };

__global__ static void group_batches(const int32_t *scores, uint32_t count,
                                    uint32_t *words) {
    uint32_t slot = blockIdx.x * blockDim.x + threadIdx.x;
    uint32_t batch = slot / DB_GROUP_DEVICE_BANDS;
    uint32_t band = slot % DB_GROUP_DEVICE_BANDS;
    uint32_t base = batch * DB_GROUP_DEVICE_LANES;
    if (base >= count) return;
    uint32_t mask = 0, members = 0, sum = 0, min = 0, max = 0;
    for (uint32_t lane = 0; lane < DB_GROUP_DEVICE_LANES && base + lane < count; ++lane) {
        uint32_t score = static_cast<uint32_t>(scores[base + lane]);
        // TODO: replace this placeholder with the fixed score band.
        uint32_t key = 0u;
        if (key == band) {
            mask |= 1u << lane;
            sum += score;
            if (!members || score < min) min = score;
            if (!members || score > max) max = score;
            ++members;
        }
    }
    uint32_t *out = words + slot * DB_GROUP_DEVICE_WORDS;
    out[DB_GROUP_DEVICE_MASK] = mask;
    out[DB_GROUP_DEVICE_COUNT] = members;
    out[DB_GROUP_DEVICE_SUM] = sum;
    out[DB_GROUP_DEVICE_MIN] = min;
    out[DB_GROUP_DEVICE_MAX] = max;
}

extern "C" DbGpuGroupDeviceStatus db_gpu_cuda_group_batches(const int32_t *scores,
                                                          uint32_t count, uint32_t *words) {
    if (!scores || !words || count == 0 || count > DB_GROUP_DEVICE_MAX_ROWS)
        return DB_GROUP_DEVICE_FAILURE;
    for (uint32_t i = 0; i < count; ++i)
        if (scores[i] < 0 || scores[i] > 100) return DB_GROUP_DEVICE_FAILURE;
    uint32_t batches = (count + DB_GROUP_DEVICE_LANES - 1u) / DB_GROUP_DEVICE_LANES;
    uint32_t slots = batches * DB_GROUP_DEVICE_BANDS;
    size_t input_bytes = count * sizeof(*scores);
    size_t output_bytes = slots * DB_GROUP_DEVICE_WORDS * sizeof(*words);
    uint32_t temp[((DB_GROUP_DEVICE_MAX_ROWS + DB_GROUP_DEVICE_LANES - 1) /
                    DB_GROUP_DEVICE_LANES) * DB_GROUP_DEVICE_BANDS *
                   DB_GROUP_DEVICE_WORDS] = {};
    int32_t *dev_scores = nullptr;
    uint32_t *dev_words = nullptr;
    int devices = 0;
    cudaError_t status = cudaGetDeviceCount(&devices);
    if (status == cudaErrorNoDevice || status == cudaErrorInsufficientDriver ||
        (status == cudaSuccess && devices == 0)) return DB_GROUP_DEVICE_UNAVAILABLE;
    if (status != cudaSuccess) return DB_GROUP_DEVICE_FAILURE;
    status = cudaMalloc(reinterpret_cast<void **>(&dev_scores), input_bytes);
    if (status == cudaSuccess)
        status = cudaMalloc(reinterpret_cast<void **>(&dev_words), output_bytes);
    if (status == cudaSuccess)
        status = cudaMemcpy(dev_scores, scores, input_bytes, cudaMemcpyHostToDevice);
    if (status == cudaSuccess) {
        (void)cudaGetLastError();
        group_batches<<<(slots + CUDA_THREADS - 1u) / CUDA_THREADS, CUDA_THREADS>>>(
            dev_scores, count, dev_words);
        status = cudaGetLastError();
    }
    if (status == cudaSuccess) status = cudaDeviceSynchronize();
    if (status == cudaSuccess)
        status = cudaMemcpy(temp, dev_words, output_bytes, cudaMemcpyDeviceToHost);
    if (dev_words) {
        cudaError_t cleanup = cudaFree(dev_words);
        if (status == cudaSuccess) status = cleanup;
    }
    if (dev_scores) {
        cudaError_t cleanup = cudaFree(dev_scores);
        if (status == cudaSuccess) status = cleanup;
    }
    if (status != cudaSuccess) return DB_GROUP_DEVICE_FAILURE;
    std::memcpy(words, temp, output_bytes);
    return DB_GROUP_DEVICE_OK;
}
