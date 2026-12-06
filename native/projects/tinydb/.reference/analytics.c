#include "analytics.h"

/* The same conservative compile-time baseline as checkpoint 9, but this
 * specialization reduces the composed selection, not either threshold sum. */
#if defined(__x86_64__) && defined(__SSE2__) && !defined(DB_COLUMN_FORCE_PORTABLE)
#include <emmintrin.h>
#include <string.h>
#define ANALYTICS_SSE2 1
#ifdef DB_COLUMN_REQUIRE_REFERENCE_PATH
#include "analytics-packed-observer.h"
#endif

/* Exactly one full batch of validated int32_t scores. memcpy avoids assuming
 * 16-byte alignment or aliasing a score array as an intrinsic vector type. */
static unsigned packed_sum4(const int32_t *scores, unsigned mask) {
    __m128i values;
    memcpy(&values, scores, sizeof values);
    __m128i keep = _mm_setr_epi32(mask & 1u ? -1 : 0, mask & 2u ? -1 : 0,
                                 mask & 4u ? -1 : 0, mask & 8u ? -1 : 0);
    values = _mm_and_si128(values, keep);
    /* (a,b,c,d) -> (a+c,b+d,c,d) -> low lane a+b+c+d. */
    values = _mm_add_epi32(values, _mm_srli_si128(values, 8));
    values = _mm_add_epi32(values, _mm_srli_si128(values, 4));
    return (unsigned)_mm_cvtsi128_si32(values);
}
#else
#define ANALYTICS_SSE2 0
#endif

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
        bool packed = false;
#if ANALYTICS_SSE2
        packed = mode == DB_COLUMN_AUTO && lanes == DB_COLUMN_LANES;
        if (packed) {
            unsigned subtotal = packed_sum4(snapshot->scores + base, mask);
            result.sum += subtotal;
#ifdef DB_COLUMN_REQUIRE_REFERENCE_PATH
            analytics_observe_packed_sum(base, mask, subtotal);
#endif
        }
#endif
        for (size_t lane = 0; lane < lanes; ++lane) {
            if (!(mask & (1u << lane))) continue;
            size_t index = base + lane;
            unsigned score = (unsigned)snapshot->scores[index];
            result.indices[result.count] = index;
            result.ids[result.count++] = snapshot->ids[index];
            /* Stable gather and extrema are scalar in both modes. A packed
             * full batch has already contributed its sum exactly once. */
            if (!packed) result.sum += score;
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
