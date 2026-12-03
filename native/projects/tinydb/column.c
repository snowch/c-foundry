#include "column.h"

DbStatus db_column_snapshot(const DbTable *table, DbColumnSnapshot *out) {
    /* TODO: validate all rows and copy into a temporary snapshot, then publish. */
    (void)table; (void)out;
    return DB_INVALID;
}

DbStatus db_column_filter(const DbColumnSnapshot *snapshot, int threshold,
                          DbColumnMode mode, DbColumnResult *out) {
    /* TODO: validate, form masks from full batches and tails, collect indices,
       IDs and sum; publish only success. Start with the portable C path. */
    (void)snapshot; (void)threshold; (void)mode; (void)out;
    return DB_INVALID;
}

DbStatus db_app_column(const DbApp *app, int threshold, DbColumnMode mode,
                       DbColumnResult *out) {
    /* TODO: take a fresh snapshot of app->table and propagate failures. */
    (void)app; (void)threshold; (void)mode; (void)out;
    return DB_INVALID;
}
