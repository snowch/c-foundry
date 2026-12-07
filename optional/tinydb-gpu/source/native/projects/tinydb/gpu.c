#include "gpu.h"
#include "gpu-device.h"

_Static_assert((int)DB_CAPACITY == (int)DB_GPU_MAX_ROWS, "review device bound");
_Static_assert((int)DB_COLUMN_LANES == (int)DB_GPU_LANES, "review batch ABI");

static int valid_snapshot(const DbColumnSnapshot *snapshot) {
    if (!snapshot || snapshot->count > DB_CAPACITY) return 0;
    for (size_t i = 0; i < snapshot->count; ++i) {
        if (snapshot->ids[i] <= 0 || snapshot->scores[i] < 0 ||
            snapshot->scores[i] > 100) return 0;
        for (size_t j = 0; j < i; ++j)
            if (snapshot->ids[j] == snapshot->ids[i]) return 0;
    }
    return 1;
}

/* One independent partial per existing 4-row logical batch. CUDA C++ code
 * implements the same wire contract, not the prior F5 portable oracle. */
static void scalar_batches(const DbColumnSnapshot *snapshot, int lo, int hi,
                           uint32_t *words) {
    for (size_t base = 0; base < snapshot->count; base += DB_GPU_LANES) {
        uint32_t *batch = words + (base / DB_GPU_LANES) * DB_GPU_WORDS;
        for (size_t lane = 0; lane < DB_GPU_LANES && base + lane < snapshot->count; ++lane) {
            int32_t score = snapshot->scores[base + lane];
            /* TODO: replace this placeholder with the inclusive predicate. */
            (void)lo; (void)hi;
            if (0) {
                uint32_t value = (uint32_t)score;
                batch[DB_GPU_MASK] |= 1u << lane;
                batch[DB_GPU_SUM] += value;
                if (!batch[DB_GPU_COUNT] || value < batch[DB_GPU_MIN])
                    batch[DB_GPU_MIN] = value;
                if (!batch[DB_GPU_COUNT] || value > batch[DB_GPU_MAX])
                    batch[DB_GPU_MAX] = value;
                ++batch[DB_GPU_COUNT];
            }
        }
    }
}

/* Validate structural claims before assembling. This is not a substitute
 * for the independent correctness oracle. A self-consistent but incorrect
 * predicate could produce legal words; tests compare exact semantics. */
static int assemble(const DbColumnSnapshot *snapshot, int lo, int hi,
                    const uint32_t *words, DbAnalyticsResult *out) {
    DbAnalyticsResult temp = {0};
    for (size_t base = 0; base < snapshot->count; base += DB_GPU_LANES) {
        const uint32_t *batch = words + (base / DB_GPU_LANES) * DB_GPU_WORDS;
        size_t lanes = snapshot->count - base;
        if (lanes > DB_GPU_LANES) lanes = DB_GPU_LANES;
        uint32_t mask = batch[DB_GPU_MASK];
        if (mask & ~((1u << lanes) - 1u)) return 0;
        uint32_t count = 0;
        for (size_t lane = 0; lane < lanes; ++lane) {
            if (!(mask & (1u << lane))) continue;
            size_t index = base + lane;
            temp.indices[temp.count] = index;
            temp.ids[temp.count++] = snapshot->ids[index];
            ++count;
        }
        if (count != batch[DB_GPU_COUNT]) return 0;
        uint32_t sum = batch[DB_GPU_SUM], min = batch[DB_GPU_MIN], max = batch[DB_GPU_MAX];
        if (count == 0) {
            if (sum || min || max) return 0;
        } else {
            if (min < (uint32_t)lo || max > (uint32_t)hi || min > max ||
                sum < count * min || sum > count * max) return 0;
            temp.sum += sum;
            if (!temp.has_rows || min < temp.min) temp.min = min;
            if (!temp.has_rows || max > temp.max) temp.max = max;
            temp.has_rows = true;
        }
        temp.masks[temp.batch_count++] = mask;
    }
    *out = temp;
    return 1;
}

DbGpuStatus db_gpu_analytics(const DbColumnSnapshot *snapshot, int lo, int hi,
                             DbGpuBackend backend, DbGpuResult *out) {
    if (!out || lo < 0 || hi > 100 || lo > hi ||
        (backend != DB_GPU_CPU_C && backend != DB_GPU_CUDA) ||
        !valid_snapshot(snapshot)) return DB_GPU_INVALID;

    uint32_t words[DB_COLUMN_BATCHES * DB_GPU_WORDS] = {0};
    DbGpuResult temp = {0};
    temp.backend = backend;
    if (backend == DB_GPU_CPU_C) {
        scalar_batches(snapshot, lo, hi, words);
    } else {
#ifdef DB_GPU_HAVE_CUDA
        if (snapshot->count) {
            DbGpuDeviceStatus status = db_gpu_cuda_batches(snapshot->scores,
                (uint32_t)snapshot->count, (int32_t)lo, (int32_t)hi, words);
            if (status == DB_GPU_DEVICE_UNAVAILABLE) return DB_GPU_UNAVAILABLE;
            if (status != DB_GPU_DEVICE_OK) return DB_GPU_FAILURE;
            temp.dispatched = true;
        }
#else
        return DB_GPU_UNAVAILABLE;
#endif
    }
    if (!assemble(snapshot, lo, hi, words, &temp.analytics)) return DB_GPU_FAILURE;
    *out = temp;
    return DB_GPU_OK;
}

DbGpuStatus db_app_gpu_analytics(const DbApp *app, int lo, int hi,
                                 DbGpuBackend backend, DbGpuResult *out) {
    if (!app || !out) return DB_GPU_INVALID;
    DbColumnSnapshot snapshot = {0};
    if (db_column_snapshot(&app->table, &snapshot) != DB_OK)
        return DB_GPU_INVALID;
    return db_gpu_analytics(&snapshot, lo, hi, backend, out);
}
