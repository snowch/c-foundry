#include "analytics.h"

DbStatus db_column_analytics(const DbColumnSnapshot *snapshot, int lo, int hi,
                             DbColumnMode mode, DbAnalyticsResult *out) {
    if (!snapshot || !out || lo < 0 || lo > hi || hi > 100 ||
        (mode != DB_COLUMN_AUTO && mode != DB_COLUMN_PORTABLE)) return DB_INVALID;

    DbColumnResult lower = {0}, above = {0};
    DbStatus status = db_column_filter(snapshot, lo, mode, &lower);
    if (status != DB_OK) return status;
    /* Above 100 cannot occur in a valid column. Avoid an invalid threshold. */
    if (hi < 100) {
        status = db_column_filter(snapshot, hi + 1, mode, &above);
        if (status != DB_OK) return status;
    }

    DbAnalyticsResult result = {0};
    for (size_t base = 0; base < snapshot->count; base += DB_COLUMN_LANES) {
        size_t batch = base / DB_COLUMN_LANES;
        unsigned mask = lower.masks[batch] & ~above.masks[batch];
        result.masks[result.batch_count++] = mask;
        size_t lanes = snapshot->count - base;
        if (lanes > DB_COLUMN_LANES) lanes = DB_COLUMN_LANES;
        for (size_t lane = 0; lane < lanes; ++lane) {
            if (!(mask & (1u << lane))) continue;
            size_t index = base + lane;
            unsigned score = (unsigned)snapshot->scores[index];
            result.indices[result.count] = index;
            result.ids[result.count++] = snapshot->ids[index];
            result.sum += score;
            if (!result.has_rows || score < result.min) result.min = score;
            if (!result.has_rows || score > result.max) result.max = score;
            result.has_rows = true;
        }
    }
    *out = result;
    return DB_OK;
}

DbStatus db_app_analytics(const DbApp *app, int lo, int hi,
                          DbColumnMode mode, DbAnalyticsResult *out) {
    if (!app || !out) return DB_INVALID;
    DbColumnSnapshot snapshot = {0};
    DbStatus status = db_column_snapshot(&app->table, &snapshot);
    if (status != DB_OK) return status;
    return db_column_analytics(&snapshot, lo, hi, mode, out);
}
