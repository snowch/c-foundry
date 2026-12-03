#include "column.h"
#include <string.h>

/* The optional path is compiled only for the x86-64 SSE2 baseline, and can
 * be disabled at build time. No runtime detection of wider ISAs is implied. */
#if defined(__x86_64__) && defined(__SSE2__) && !defined(DB_COLUMN_FORCE_PORTABLE)
#include <emmintrin.h>
#define COLUMN_SSE2 1
#else
#define COLUMN_SSE2 0
#endif

DbStatus db_column_snapshot(const DbTable *table, DbColumnSnapshot *out) {
    if (!table || !out || table->count > DB_CAPACITY) return DB_INVALID;
    DbColumnSnapshot temp = {0};
    for (size_t i = 0; i < table->count; ++i) {
        const DbRow *row = &table->rows[i];
        const char *end = memchr(row->name, 0, sizeof row->name);
        if (row->id <= 0 || row->score < 0 || row->score > 100 ||
            !end || end == row->name) return DB_INVALID;
        for (size_t j = 0; j < i; ++j)
            if (temp.ids[j] == row->id) return DB_INVALID;
        temp.ids[i] = row->id;
        temp.scores[i] = row->score;
    }
    temp.count = table->count;
    *out = temp;
    return DB_OK;
}

DbStatus db_column_filter(const DbColumnSnapshot *snapshot, int threshold,
                          DbColumnMode mode, DbColumnResult *out) {
    if (!snapshot || !out || snapshot->count > DB_CAPACITY ||
        threshold < 0 || threshold > 100 ||
        (mode != DB_COLUMN_AUTO && mode != DB_COLUMN_PORTABLE)) return DB_INVALID;
    for (size_t i = 0; i < snapshot->count; ++i) {
        if (snapshot->ids[i] <= 0 || snapshot->scores[i] < 0 ||
            snapshot->scores[i] > 100) return DB_INVALID;
        for (size_t j = 0; j < i; ++j)
            if (snapshot->ids[j] == snapshot->ids[i]) return DB_INVALID;
    }
    DbColumnResult result = {0};
    result.path = DB_COLUMN_SCALAR;
    for (size_t base = 0; base < snapshot->count; base += DB_COLUMN_LANES) {
        size_t remaining = snapshot->count - base;
        size_t lanes = remaining < DB_COLUMN_LANES ? remaining : DB_COLUMN_LANES;
        unsigned mask = 0;
#if COLUMN_SSE2
        if (mode == DB_COLUMN_AUTO && lanes == DB_COLUMN_LANES) {
            __m128i values;
            memcpy(&values, snapshot->scores + base, sizeof values);
            __m128i cmp = _mm_cmpgt_epi32(values, _mm_set1_epi32(threshold - 1));
            mask = (unsigned)_mm_movemask_ps(_mm_castsi128_ps(cmp));
            result.path = DB_COLUMN_SSE2;
        } else
#endif
        {
            for (size_t lane = 0; lane < lanes; ++lane)
                if (snapshot->scores[base + lane] >= threshold)
                    mask |= 1u << lane;
        }
        result.masks[result.batch_count++] = mask;
        for (size_t lane = 0; lane < lanes; ++lane) {
            if (!(mask & (1u << lane))) continue;
            size_t index = base + lane;
            result.indices[result.count] = index;
            result.ids[result.count++] = snapshot->ids[index];
            result.sum += (unsigned)snapshot->scores[index];
        }
    }
    *out = result;
    return DB_OK;
}

DbStatus db_app_column(const DbApp *app, int threshold, DbColumnMode mode,
                       DbColumnResult *out) {
    if (!app || !out) return DB_INVALID;
    DbColumnSnapshot snapshot = {0};
    DbStatus status = db_column_snapshot(&app->table, &snapshot);
    if (status != DB_OK) return status;
    return db_column_filter(&snapshot, threshold, mode, out);
}
