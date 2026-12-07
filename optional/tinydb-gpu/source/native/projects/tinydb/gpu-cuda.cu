// Optional CUDA C++ translation unit. Not ISO C, WebGPU, or WGSL.
#include "gpu-device.h"
#include <cuda_runtime.h>
#include <cstring>

enum { CUDA_THREADS = 32 };

__global__ static void filter_batches(const int32_t *scores, uint32_t count,
                                      int32_t lo, int32_t hi, uint32_t *words) {
    // Independent CUDA invocation owns one logical four-row batch. Excess
    // threads return before reading or writing any memory. No global barrier,
    // shared output word, or schedule-dependent ordering.
    uint32_t batch = blockIdx.x * blockDim.x + threadIdx.x;
    uint32_t base = batch * DB_GPU_LANES;
    if (base >= count) return;
    uint32_t mask = 0, selected = 0, sum = 0, min = 0, max = 0;
    for (uint32_t lane = 0; lane < DB_GPU_LANES && base + lane < count; ++lane) {
        int32_t score = scores[base + lane];
        // TODO: replace this placeholder with the inclusive predicate.
        (void)lo; (void)hi;
        if (false) {
            uint32_t value = static_cast<uint32_t>(score);
            mask |= 1u << lane;
            sum += value;
            if (!selected || value < min) min = value;
            if (!selected || value > max) max = value;
            ++selected;
        }
    }
    uint32_t *out = words + batch * DB_GPU_WORDS;
    out[DB_GPU_MASK] = mask;
    out[DB_GPU_COUNT] = selected;
    out[DB_GPU_SUM] = sum;
    out[DB_GPU_MIN] = min;
    out[DB_GPU_MAX] = max;
}

extern "C" DbGpuDeviceStatus db_gpu_cuda_batches(const int32_t *scores, uint32_t count,
                                                  int32_t lo, int32_t hi, uint32_t *words) {
    if (!scores || !words || count == 0 || count > DB_GPU_MAX_ROWS ||
        lo < 0 || hi > 100 || lo > hi) return DB_GPU_DEVICE_FAILURE;
    uint32_t batches = (count + DB_GPU_LANES - 1u) / DB_GPU_LANES;
    size_t input_bytes = count * sizeof(*scores);
    size_t output_bytes = batches * DB_GPU_WORDS * sizeof(*words);
    uint32_t temp[((DB_GPU_MAX_ROWS + DB_GPU_LANES - 1) / DB_GPU_LANES) * DB_GPU_WORDS] = {};
    int32_t *dev_scores = nullptr;
    uint32_t *dev_words = nullptr;
    int devices = 0;
    cudaError_t status = cudaGetDeviceCount(&devices);
    if (status == cudaErrorNoDevice || status == cudaErrorInsufficientDriver ||
        (status == cudaSuccess && devices == 0)) return DB_GPU_DEVICE_UNAVAILABLE;
    if (status != cudaSuccess) return DB_GPU_DEVICE_FAILURE;
    status = cudaMalloc(reinterpret_cast<void **>(&dev_scores), input_bytes);
    if (status == cudaSuccess)
        status = cudaMalloc(reinterpret_cast<void **>(&dev_words), output_bytes);
    if (status == cudaSuccess)
        status = cudaMemcpy(dev_scores, scores, input_bytes, cudaMemcpyHostToDevice);
    if (status == cudaSuccess) {
        // Discard unrelated earlier runtime error before checking this launch.
        (void)cudaGetLastError();
        filter_batches<<<(batches + CUDA_THREADS - 1u) / CUDA_THREADS, CUDA_THREADS>>>(
            dev_scores, count, lo, hi, dev_words);
        status = cudaGetLastError();
    }
    if (status == cudaSuccess) status = cudaDeviceSynchronize();
    if (status == cudaSuccess)
        status = cudaMemcpy(temp, dev_words, output_bytes, cudaMemcpyDeviceToHost);
    // Every successful allocation has precisely one free attempt, including
    // failure paths; preserve the first error and never publish on cleanup failure.
    if (dev_words) {
        cudaError_t cleanup = cudaFree(dev_words);
        if (status == cudaSuccess) status = cleanup;
    }
    if (dev_scores) {
        cudaError_t cleanup = cudaFree(dev_scores);
        if (status == cudaSuccess) status = cleanup;
    }
    if (status != cudaSuccess) return DB_GPU_DEVICE_FAILURE;
    std::memcpy(words, temp, output_bytes);
    return DB_GPU_DEVICE_OK;
}
