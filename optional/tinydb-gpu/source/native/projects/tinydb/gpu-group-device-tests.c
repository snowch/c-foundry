/* Host-only injected C ABI tests. Never link into the actual CUDA runner. */
#include "gpu-group.h"
#include "gpu-group-device.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(e) do { if (!(e)) { fprintf(stderr, "GROUP FAULT FAIL:%d: %s\n", \
                                    __LINE__, #e); return EXIT_FAILURE; } } while (0)
static unsigned scenario, calls;
DbGpuGroupDeviceStatus db_gpu_cuda_group_batches(const int32_t *scores,
                                                uint32_t count, uint32_t *words) {
    ++calls;
    (void)scores; (void)count;
    /* Input is one low and one high row. Write partial output before
     * errors; successful malformed cases exercise partition and bounds. */
    uint32_t *low = words;
    uint32_t *mid = low + DB_GROUP_DEVICE_WORDS;
    uint32_t *high = mid + DB_GROUP_DEVICE_WORDS;
    low[DB_GROUP_DEVICE_MASK] = 1;
    low[DB_GROUP_DEVICE_COUNT] = 1;
    low[DB_GROUP_DEVICE_SUM] = 20;
    low[DB_GROUP_DEVICE_MIN] = 20;
    low[DB_GROUP_DEVICE_MAX] = 20;
    high[DB_GROUP_DEVICE_MASK] = 2;
    high[DB_GROUP_DEVICE_COUNT] = 1;
    high[DB_GROUP_DEVICE_SUM] = 80;
    high[DB_GROUP_DEVICE_MIN] = 80;
    high[DB_GROUP_DEVICE_MAX] = 80;
    switch (scenario) {
    case 0: return DB_GROUP_DEVICE_FAILURE;
    case 1: return DB_GROUP_DEVICE_UNAVAILABLE;
    case 2: low[DB_GROUP_DEVICE_MASK] = 5; break; // invalid tail bit
    case 3: high[DB_GROUP_DEVICE_MASK] = 1; break; // overlap
    case 4: memset(high, 0, DB_GROUP_DEVICE_WORDS * sizeof *high); break; // hole
    case 5: high[DB_GROUP_DEVICE_COUNT] = 2; break;
    case 6: mid[DB_GROUP_DEVICE_SUM] = 60; break; // aggregate in empty group
    case 7: low[DB_GROUP_DEVICE_MAX] = 50; break; // outside its band
    case 8: high[DB_GROUP_DEVICE_SUM] = 101; break;
    case 9: high[DB_GROUP_DEVICE_MIN] = 90; break;
    case 10: return (DbGpuGroupDeviceStatus)99;
    default: break;
    }
    return DB_GROUP_DEVICE_OK;
}
int main(void) {
    DbColumnSnapshot s = {.count=2, .ids={42,9}, .scores={20,80}};
    DbGpuGroupResult out = {.bands={{.count=1,.sum=12}}};
    unsigned char saved[sizeof out];
    memcpy(saved, &out, sizeof out);
    for (scenario = 0; scenario <= 10; ++scenario) {
        CHECK(db_gpu_group(&s, DB_GPU_CUDA, &out) ==
              (scenario == 1 ? DB_GPU_UNAVAILABLE : DB_GPU_FAILURE));
        CHECK(memcmp(saved, &out, sizeof out) == 0);
    }
    CHECK(calls == 11);
    s.scores[0] = -1;
    CHECK(db_gpu_group(&s, DB_GPU_CUDA, &out) == DB_GPU_INVALID);
    CHECK(calls == 11 && memcmp(saved, &out, sizeof out) == 0);
    s.scores[0] = 20;
    CHECK(db_gpu_group(&s, DB_GPU_CUDA, &out) == DB_GPU_OK);
    CHECK(calls == 12 && out.dispatched && out.bands[0].ids[0] == 42 &&
          out.bands[2].ids[0] == 9 && out.bands[2].sum == 80);
    s.count = 0;
    CHECK(db_gpu_group(&s, DB_GPU_CUDA, &out) == DB_GPU_OK);
    CHECK(calls == 12 && !out.dispatched && out.backend == DB_GPU_CUDA);
    for (size_t g = 0; g < DB_GPU_GROUP_BANDS; ++g)
        CHECK(out.bands[g].count == 0 && !out.bands[g].has_rows);
    puts("PASS TinyDB grouped host-only C ABI fault controls (no CUDA execution)");
    return EXIT_SUCCESS;
}
