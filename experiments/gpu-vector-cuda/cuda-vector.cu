/* External CUDA runtime API vector example. Not executed by Browser Linux or
 * by this WebGPU lesson. Compile/run on a provisioned compatible CUDA host. */
#include <cuda_runtime.h>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cerrno>
#include <vector>

constexpr unsigned CAPACITY = 257, BLOCK = 8;
constexpr uint32_t SEED = 3;

__global__ void vector_add(const uint32_t *a, const uint32_t *b,
                           uint32_t *output, unsigned count)
{
    const unsigned i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < count) output[i] = a[i] + b[i];
}

static bool ok(cudaError_t result, const char *operation)
{
    if (result == cudaSuccess) return true;
    std::fprintf(stderr, "%s: %s\n", operation, cudaGetErrorString(result));
    return false;
}

int main(int argc, char **argv)
{
    unsigned count = 9;
    if (argc > 2) { std::fprintf(stderr, "usage: vector-add [0..257]\n"); return 2; }
    if (argc == 2) {
        char *end = nullptr;
        errno = 0;
        unsigned long value = std::strtoul(argv[1], &end, 10);
        if (!argv[1][0] || argv[1][0] == '-' || errno || *end || value > CAPACITY) {
            std::fprintf(stderr, "count must be 0..257\n"); return 2;
        }
        count = static_cast<unsigned>(value);
    }
    if (!count) { std::puts("Zero elements: no device allocation or launch."); return 0; }

    std::vector<uint32_t> a(count), b(count), actual(count);
    for (unsigned i = 0; i < count; ++i) { a[i] = SEED + i; b[i] = 2u * i + 1u; }
    if (count > 1) { a[1] = UINT32_MAX; b[1] = 2u; }
    const size_t bytes = count * sizeof(uint32_t);
    uint32_t *da = nullptr, *db = nullptr, *dc = nullptr;
    int status = 1;
    if (ok(cudaMalloc(reinterpret_cast<void **>(&da), bytes), "cudaMalloc(a)") &&
        ok(cudaMalloc(reinterpret_cast<void **>(&db), bytes), "cudaMalloc(b)") &&
        ok(cudaMalloc(reinterpret_cast<void **>(&dc), bytes), "cudaMalloc(output)") &&
        ok(cudaMemcpy(da, a.data(), bytes, cudaMemcpyHostToDevice), "upload a") &&
        ok(cudaMemcpy(db, b.data(), bytes, cudaMemcpyHostToDevice), "upload b")) {
        const unsigned groups = (count + BLOCK - 1u) / BLOCK;
        vector_add<<<groups, BLOCK>>>(da, db, dc, count);
        if (ok(cudaGetLastError(), "launch") && ok(cudaDeviceSynchronize(), "synchronize") &&
            ok(cudaMemcpy(actual.data(), dc, bytes, cudaMemcpyDeviceToHost), "readback")) {
            status = 0;
            for (unsigned i = 0; i < count; ++i) {
                const uint32_t expected = static_cast<uint32_t>(uint64_t(a[i]) + b[i]);
                std::printf("%u: %u + %u -> %u (expected %u)\n",
                            i, a[i], b[i], actual[i], expected);
                if (actual[i] != expected) status = 1;
            }
            std::puts(status ? "Mismatch." : "All CUDA readback values match independent CPU addition.");
        }
    }
    if (dc && !ok(cudaFree(dc), "free output")) status = 1;
    if (db && !ok(cudaFree(db), "free b")) status = 1;
    if (da && !ok(cudaFree(da), "free a")) status = 1;
    return status;
}
