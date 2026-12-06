/* Host-only fault injection; never link this test double into gpu-tests or
 * into a CUDA executable. No actual device execution is claimed. */
#include "gpu.h"
#include "gpu-device.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(x) do { if (!(x)) { fprintf(stderr, "FAULT CONTROL FAIL:%d: %s\n", \
                            __LINE__, #x); return EXIT_FAILURE; } } while (0)
static unsigned scenario, calls;
DbGpuDeviceStatus db_gpu_cuda_batches(const int32_t *scores, uint32_t count,
                                      int32_t lo, int32_t hi, uint32_t *words) {
    ++calls;
    (void)scores; (void)count; (void)lo; (void)hi;
    /* Partial write before returned error, or structurally malformed words. */
    words[DB_GPU_MASK] = scenario == 2 ? 8u : 1u;
    words[DB_GPU_COUNT] = scenario == 3 ? 2u : 1u;
    words[DB_GPU_SUM] = scenario == 4 ? 101u : 50u;
    words[DB_GPU_MIN] = 50u;
    words[DB_GPU_MAX] = 50u;
    if (scenario == 0) return DB_GPU_DEVICE_FAILURE;
    if (scenario == 1) return DB_GPU_DEVICE_UNAVAILABLE;
    if (scenario == 5) return (DbGpuDeviceStatus)99;
    return DB_GPU_DEVICE_OK;
}
int main(void) {
    DbColumnSnapshot s = {.count=1, .ids={9}, .scores={50}};
    DbGpuResult out = {.analytics={.count=1, .sum=17}};
    unsigned char before[sizeof out];
    memcpy(before, &out, sizeof out);
    for (scenario=0; scenario<6; ++scenario) {
        CHECK(db_gpu_analytics(&s, 0, 100, DB_GPU_CUDA, &out) ==
              (scenario == 1 ? DB_GPU_UNAVAILABLE : DB_GPU_FAILURE));
        CHECK(memcmp(before, &out, sizeof out) == 0);
    }
    CHECK(calls == 6);
    CHECK(db_gpu_analytics(&s, 91, 0, DB_GPU_CUDA, &out) == DB_GPU_INVALID);
    CHECK(calls == 6);
    CHECK(memcmp(before, &out, sizeof out) == 0);
    s.count = 0;
    CHECK(db_gpu_analytics(&s, 0, 100, DB_GPU_CUDA, &out) == DB_GPU_OK);
    CHECK(calls == 6 && !out.dispatched && out.analytics.count == 0);
    puts("PASS TinyDB host-only injected device fault controls (no CUDA execution)");
    return EXIT_SUCCESS;
}
