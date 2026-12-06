#include "gpu-group.h"
#include "gpu-group-device.h"

_Static_assert((int)DB_CAPACITY == (int)DB_GROUP_DEVICE_MAX_ROWS, "review row bound");
_Static_assert((int)DB_COLUMN_LANES == (int)DB_GROUP_DEVICE_LANES, "review batch ABI");
_Static_assert((int)DB_GPU_GROUP_BANDS == (int)DB_GROUP_DEVICE_BANDS, "review band ABI");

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

static unsigned band_for_score(unsigned score) {
    if (score < 50) return DB_GPU_GROUP_LOW;
    if (score < 80) return DB_GPU_GROUP_MIDDLE;
    return DB_GPU_GROUP_HIGH;
}

/* Scalar implementation iterates rows directly, independent of the CUDA
 * wire format and the partition/merge logic below. */
static void scalar_group(const DbColumnSnapshot *s, DbGpuGroupResult *out) {
    for (size_t i = 0; i < s->count; ++i) {
        unsigned score = (unsigned)s->scores[i];
        DbGpuGroup *group = &out->bands[band_for_score(score)];
        group->indices[group->count] = i;
        group->ids[group->count++] = s->ids[i];
        group->sum += score;
        if (!group->has_rows || score < group->min) group->min = score;
        if (!group->has_rows || score > group->max) group->max = score;
        group->has_rows = true;
    }
}

#ifdef DB_GPU_GROUP_HAVE_CUDA
/* Validate the wire structure before publication, not a correctness oracle:
 * an internally consistent but incorrect partial can pass these checks.
 * Independent tests compare each member and aggregate to original rows. */
static int merge_batches(const DbColumnSnapshot *s, const uint32_t *words,
                         DbGpuGroupResult *out) {
    const uint32_t lower[] = {0, 50, 80};
    const uint32_t upper[] = {49, 79, 100};
    for (size_t base = 0; base < s->count; base += DB_GROUP_DEVICE_LANES) {
        size_t lanes = s->count - base;
        if (lanes > DB_GROUP_DEVICE_LANES) lanes = DB_GROUP_DEVICE_LANES;
        uint32_t valid = (1u << lanes) - 1u, seen = 0;
        for (size_t band = 0; band < DB_GPU_GROUP_BANDS; ++band) {
            const uint32_t *p = words +
                ((base / DB_GROUP_DEVICE_LANES) * DB_GPU_GROUP_BANDS + band) *
                DB_GROUP_DEVICE_WORDS;
            uint32_t mask = p[DB_GROUP_DEVICE_MASK], count = p[DB_GROUP_DEVICE_COUNT];
            uint32_t sum = p[DB_GROUP_DEVICE_SUM], min = p[DB_GROUP_DEVICE_MIN];
            uint32_t max = p[DB_GROUP_DEVICE_MAX];
            if ((mask & ~valid) || (mask & seen)) return 0;
            seen |= mask;
            DbGpuGroup *group = &out->bands[band];
            uint32_t members = 0;
            for (size_t lane = 0; lane < lanes; ++lane) {
                if (!(mask & (1u << lane))) continue;
                if (group->count >= DB_CAPACITY) return 0;
                group->indices[group->count] = base + lane;
                group->ids[group->count++] = s->ids[base + lane];
                ++members;
            }
            if (count != members) return 0;
            if (!count) {
                if (sum || min || max) return 0;
            } else {
                /* count <= 4; after bounds checks multiplication is safe. */
                if (min < lower[band] || max > upper[band] || min > max ||
                    sum < count * min || sum > count * max) return 0;
                group->sum += sum;
                if (!group->has_rows || min < group->min) group->min = min;
                if (!group->has_rows || max > group->max) group->max = max;
                group->has_rows = true;
            }
        }
        if (seen != valid) return 0;
    }
    return 1;
}
#endif

DbGpuStatus db_gpu_group(const DbColumnSnapshot *snapshot, DbGpuBackend backend,
                         DbGpuGroupResult *out) {
    if (!out || (backend != DB_GPU_CPU_C && backend != DB_GPU_CUDA) ||
        !valid_snapshot(snapshot)) return DB_GPU_INVALID;
    DbGpuGroupResult temp = {0};
    temp.backend = backend;
    if (backend == DB_GPU_CPU_C) {
        scalar_group(snapshot, &temp);
    } else {
#ifdef DB_GPU_GROUP_HAVE_CUDA
        if (snapshot->count) {
            uint32_t words[DB_COLUMN_BATCHES * DB_GPU_GROUP_BANDS *
                           DB_GROUP_DEVICE_WORDS] = {0};
            DbGpuGroupDeviceStatus status = db_gpu_cuda_group_batches(snapshot->scores,
                (uint32_t)snapshot->count, words);
            if (status == DB_GROUP_DEVICE_UNAVAILABLE) return DB_GPU_UNAVAILABLE;
            if (status != DB_GROUP_DEVICE_OK) return DB_GPU_FAILURE;
            if (!merge_batches(snapshot, words, &temp)) return DB_GPU_FAILURE;
            temp.dispatched = true;
        }
#else
        return DB_GPU_UNAVAILABLE;
#endif
    }
    *out = temp;
    return DB_GPU_OK;
}

DbGpuStatus db_app_gpu_group(const DbApp *app, DbGpuBackend backend,
                             DbGpuGroupResult *out) {
    if (!app || !out) return DB_GPU_INVALID;
    DbColumnSnapshot snapshot = {0};
    if (db_column_snapshot(&app->table, &snapshot) != DB_OK) return DB_GPU_INVALID;
    return db_gpu_group(&snapshot, backend, out);
}
