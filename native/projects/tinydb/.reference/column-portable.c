/* A complete portable-only answer to the learner checkpoint. This is a
 * separate comparison implementation, never selected for the student target. */
#include "column.h"
#include <string.h>

DbStatus db_column_snapshot(const DbTable *table, DbColumnSnapshot *out) {
    if (!table || !out || table->count > DB_CAPACITY) return DB_INVALID;
    DbColumnSnapshot copy = {0};
    for (size_t i = 0; i < table->count; ++i) {
        const DbRow *row = &table->rows[i];
        if (row->id <= 0 || row->score < 0 || row->score > 100 ||
            !row->name[0] || !memchr(row->name, 0, sizeof row->name))
            return DB_INVALID;
        for (size_t j = 0; j < i; ++j)
            if (copy.ids[j] == row->id) return DB_INVALID;
        copy.ids[i] = row->id;
        copy.scores[i] = row->score;
    }
    copy.count = table->count;
    *out = copy;
    return DB_OK;
}

DbStatus db_column_filter(const DbColumnSnapshot *snapshot, int threshold,
                          DbColumnMode mode, DbColumnResult *out) {
    if (!snapshot || !out || snapshot->count > DB_CAPACITY ||
        threshold < 0 || threshold > 100 ||
        (mode != DB_COLUMN_AUTO && mode != DB_COLUMN_PORTABLE))
        return DB_INVALID;
    DbColumnResult result = {0};
    result.path = DB_COLUMN_SCALAR;
    result.batch_count = (snapshot->count + DB_COLUMN_LANES - 1) / DB_COLUMN_LANES;
    /* One ordinary C pass. The local result is discarded on any failure. */
    for (size_t i = 0; i < snapshot->count; ++i) {
        if (snapshot->ids[i] <= 0 || snapshot->scores[i] < 0 ||
            snapshot->scores[i] > 100) return DB_INVALID;
        for (size_t j = 0; j < i; ++j)
            if (snapshot->ids[j] == snapshot->ids[i]) return DB_INVALID;
        if (snapshot->scores[i] < threshold) continue;
        result.masks[i / DB_COLUMN_LANES] |= 1u << (i % DB_COLUMN_LANES);
        result.indices[result.count] = i;
        result.ids[result.count++] = snapshot->ids[i];
        result.sum += (unsigned)snapshot->scores[i];
    }
    *out = result;
    return DB_OK;
}

DbStatus db_app_column(const DbApp *app, int threshold, DbColumnMode mode,
                       DbColumnResult *out) {
    if (!app || !out) return DB_INVALID;
    DbColumnSnapshot snapshot = {0};
    DbStatus status = db_column_snapshot(&app->table, &snapshot);
    return status == DB_OK ? db_column_filter(&snapshot, threshold, mode, out)
                           : status;
}
