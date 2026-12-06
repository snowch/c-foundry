#ifndef TINYDB_ANALYTICS_H
#define TINYDB_ANALYTICS_H
#include "column.h"
#include <stdbool.h>

typedef struct {
    size_t count, batch_count;
    size_t indices[DB_CAPACITY];
    int ids[DB_CAPACITY];
    unsigned masks[DB_COLUMN_BATCHES];
    unsigned sum, min, max;
    bool has_rows;
} DbAnalyticsResult;

/* Inclusive score range within 0..100; compose actual column filter calls.
 * On success masks contain only live selected lanes, IDs and indices are
 * copied in storage order. Empty selection has zero sum/min/max and false
 * has_rows (not SQL NULL). All nonnull objects occupy separate valid storage.
 * Invalid input or collaborator failure leaves the caller's output unchanged.
 * Neither action mutates input. Mode is forwarded to each filter and governs
 * the optional SUM specialization. AUTO may reduce complete batches with
 * guarded x86-64 SSE2; rejected lanes contribute zero, tails remain scalar.
 * PORTABLE selects scalar source for SUM (compiler optimization is separate).
 * Portable-only learner code is valid. Gather and min/max stay scalar in
 * both paths; no new result field, ISA guarantee or performance claim. */
DbStatus db_column_analytics(const DbColumnSnapshot *snapshot, int lo, int hi,
                             DbColumnMode mode, DbAnalyticsResult *out);
/* A fresh owned snapshot of the initialized app each time. */
DbStatus db_app_analytics(const DbApp *app, int lo, int hi,
                          DbColumnMode mode, DbAnalyticsResult *out);
#endif
