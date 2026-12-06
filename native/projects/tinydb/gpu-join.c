#include "gpu-join.h"
#include "gpu-join-device.h"

_Static_assert((int)DB_CAPACITY == (int)DB_GPU_MAX_ROWS, "review device bound");
_Static_assert(DB_GPU_MAX_ROWS > 0 && DB_GPU_MAX_ROWS < 32, "mask bound");
_Static_assert((int)DB_JOIN_CAPACITY == DB_GPU_MAX_ROWS * DB_GPU_MAX_ROWS, "pair bound");

static bool valid_backend(DbGpuBackend backend) {
    return backend == DB_GPU_CPU_C || backend == DB_GPU_CUDA;
}
static bool valid_snapshot(const DbColumnSnapshot *s) {
    if (!s || s->count > DB_CAPACITY) return false;
    for (size_t i = 0; i < s->count; ++i) {
        if (s->ids[i] <= 0 || s->scores[i] < 0 || s->scores[i] > 100) return false;
        for (size_t j = 0; j < i; ++j)
            if (s->ids[j] == s->ids[i]) return false;
    }
    return true;
}
/* Sorting only owned copies makes canonical order independent of insertion
 * order, accelerator scheduling, and equal-score multiplicity. */
static DbColumnSnapshot sorted(const DbColumnSnapshot *s) {
    DbColumnSnapshot copy = {0};
    copy.count = s->count;
    for (size_t i = 0; i < s->count; ++i) {
        size_t j = i;
        while (j && copy.ids[j-1] > s->ids[i]) {
            copy.ids[j] = copy.ids[j-1];
            copy.scores[j] = copy.scores[j-1];
            --j;
        }
        copy.ids[j] = s->ids[i];
        copy.scores[j] = s->scores[i];
    }
    return copy;
}
static void scalar_masks(const DbColumnSnapshot *left, const DbColumnSnapshot *right,
                          uint32_t *masks) {
    for (size_t i = 0; i < left->count; ++i)
        for (size_t j = 0; j < right->count; ++j) {
            /* TODO: test score equality before setting this right-row bit. */
            (void)left; (void)right;
            if (false) masks[i] |= UINT32_C(1) << j;
        }
}
static bool assemble(const DbColumnSnapshot *left, const DbColumnSnapshot *right,
                     const uint32_t *masks, DbGpuJoinResult *temp) {
    const uint32_t allowed = (UINT32_C(1) << right->count) - UINT32_C(1);
    for (size_t i = 0; i < left->count; ++i) {
        if (masks[i] & ~allowed) return false;
        for (size_t j = 0; j < right->count; ++j) {
            if (!(masks[i] & (UINT32_C(1) << j))) continue;
            if (left->scores[i] != right->scores[j] ||
                temp->count == DB_JOIN_CAPACITY) return false;
            temp->pairs[temp->count++] = (DbJoinPair){left->ids[i], right->ids[j], left->scores[i]};
        }
    }
    return true;
}
DbGpuStatus db_gpu_join(const DbColumnSnapshot *left, const DbColumnSnapshot *right,
                        DbGpuBackend backend, DbGpuJoinResult *out) {
    if (!out || !valid_backend(backend) ||
        !valid_snapshot(left) || !valid_snapshot(right)) return DB_GPU_INVALID;
    const DbColumnSnapshot l = sorted(left), r = sorted(right);
    uint32_t masks[DB_GPU_MAX_ROWS] = {0};
    DbGpuJoinResult temp = {0};
    temp.left_count = l.count;
    temp.right_count = r.count;
    temp.backend = backend;
    if (backend == DB_GPU_CPU_C) {
        scalar_masks(&l, &r, masks);
    } else {
#ifdef DB_GPU_HAVE_CUDA
        if (l.count && r.count) {
            DbGpuDeviceStatus status = db_gpu_cuda_join_masks(l.scores, (uint32_t)l.count,
                                                              r.scores, (uint32_t)r.count, masks);
            if (status == DB_GPU_DEVICE_UNAVAILABLE) return DB_GPU_UNAVAILABLE;
            if (status != DB_GPU_DEVICE_OK) return DB_GPU_FAILURE;
            temp.dispatched = true;
        }
#else
        return DB_GPU_UNAVAILABLE;
#endif
    }
    if (!assemble(&l, &r, masks, &temp)) return DB_GPU_FAILURE;
    *out = temp;
    return DB_GPU_OK;
}
static bool valid_spec(const DbSelectSpec *s) {
    return s && s->id_lo > 0 && s->id_lo <= s->id_hi &&
        s->score_lo >= 0 && s->score_lo <= s->score_hi && s->score_hi <= 100 &&
        (s->order == DB_SELECT_AUTO || s->order == DB_SELECT_ID_FIRST || s->order == DB_SELECT_SCORE_FIRST) &&
        (s->id_mode == DB_PLAN_AUTO || s->id_mode == DB_PLAN_SCAN || s->id_mode == DB_PLAN_INDEX) &&
        (s->score_mode == DB_COLUMN_AUTO || s->score_mode == DB_COLUMN_PORTABLE);
}
static bool from_selection(const DbSelectResult *s, DbColumnSnapshot *out) {
    if (s->rows.count > DB_CAPACITY) return false;
    DbColumnSnapshot copy = {0};
    copy.count = s->rows.count;
    for (size_t i = 0; i < copy.count; ++i) {
        copy.ids[i] = s->rows.rows[i].id;
        copy.scores[i] = s->rows.rows[i].score;
    }
    if (!valid_snapshot(&copy)) return false;
    *out = copy;
    return true;
}
DbGpuJoinStatus db_app_gpu_join(const DbApp *left, const DbSelectSpec *left_spec,
                               const DbApp *right, const DbSelectSpec *right_spec,
                               DbGpuBackend backend, DbGpuJoinResult *out) {
    if (!left || !right || !out || !valid_backend(backend) ||
        !valid_spec(left_spec) || !valid_spec(right_spec))
        return (DbGpuJoinStatus){.phase=GPU_JOIN_ARGUMENT,.status=DB_GPU_INVALID};
    DbColumnSnapshot l = {0}, r = {0}, validated = {0};
    DbSelectResult ls = {0}, rs = {0};
    DbSelectStatus selection = {.phase=SELECT_ARGUMENT,.db_status=DB_INVALID};
    if (db_column_snapshot(&left->table, &validated) != DB_OK)
        return (DbGpuJoinStatus){GPU_JOIN_LEFT,DB_GPU_INVALID,selection};
    selection = db_app_select(left, left_spec, &ls);
    if (selection.phase != SELECT_DONE)
        return (DbGpuJoinStatus){GPU_JOIN_LEFT,DB_GPU_INVALID,selection};
    if (!from_selection(&ls, &l))
        return (DbGpuJoinStatus){GPU_JOIN_LEFT,DB_GPU_INVALID,{.phase=SELECT_INCONSISTENT,.db_status=DB_INVALID}};
    if (db_column_snapshot(&right->table, &validated) != DB_OK)
        return (DbGpuJoinStatus){GPU_JOIN_RIGHT,DB_GPU_INVALID,{.phase=SELECT_ARGUMENT,.db_status=DB_INVALID}};
    selection = db_app_select(right, right_spec, &rs);
    if (selection.phase != SELECT_DONE)
        return (DbGpuJoinStatus){GPU_JOIN_RIGHT,DB_GPU_INVALID,selection};
    if (!from_selection(&rs, &r))
        return (DbGpuJoinStatus){GPU_JOIN_RIGHT,DB_GPU_INVALID,{.phase=SELECT_INCONSISTENT,.db_status=DB_INVALID}};
    DbGpuStatus status = db_gpu_join(&l, &r, backend, out);
    return (DbGpuJoinStatus){.phase=status == DB_GPU_OK ? GPU_JOIN_DONE : GPU_JOIN_COMPUTE,.status=status};
}
