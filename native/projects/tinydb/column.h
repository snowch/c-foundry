#ifndef TINYDB_COLUMN_H
#define TINYDB_COLUMN_H
#include "app.h"
#include <stdint.h>

enum { DB_COLUMN_LANES = 4, DB_COLUMN_BATCHES = (DB_CAPACITY + 3) / 4 };
typedef struct {
    size_t count;
    int ids[DB_CAPACITY];
    int32_t scores[DB_CAPACITY];
} DbColumnSnapshot;
typedef enum { DB_COLUMN_AUTO, DB_COLUMN_PORTABLE } DbColumnMode;
typedef enum { DB_COLUMN_SCALAR, DB_COLUMN_SSE2 } DbColumnPath;
typedef struct {
    size_t count, batch_count;
    size_t indices[DB_CAPACITY];
    int ids[DB_CAPACITY];
    unsigned masks[DB_COLUMN_BATCHES];
    unsigned sum;
    DbColumnPath path;
} DbColumnResult;

/* All nonnull inputs and outputs have valid, initialized, separate storage.
 * A snapshot owns copied IDs and scores in table insertion order. Invalid
 * count, ID, duplicate ID, name or score: DB_INVALID, no output publication. */
DbStatus db_column_snapshot(const DbTable *table, DbColumnSnapshot *out);
/* Inclusive score >= threshold, domain 0..100. Validate snapshot and mode
 * before publishing. Masks represent four logical rows per batch (bit 0 is
 * lowest index); missing tail lanes are zero. Empty returns count/sum zero.
 * AUTO may use a compiled x86-64 SSE2 baseline; PORTABLE always uses C.
 * Neither path changes the snapshot. No SQL syntax or performance guarantee. */
DbStatus db_column_filter(const DbColumnSnapshot *snapshot, int threshold,
                          DbColumnMode mode, DbColumnResult *out);
/* Build a fresh copied snapshot from the actual initialized app each call. */
DbStatus db_app_column(const DbApp *app, int threshold, DbColumnMode mode,
                       DbColumnResult *out);
#endif
