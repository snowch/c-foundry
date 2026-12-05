#include "analytics.h"

DbStatus db_column_analytics(const DbColumnSnapshot *snapshot, int lo, int hi,
                             DbColumnMode mode, DbAnalyticsResult *out) {
    /* TODO: validate the range; compose inclusive lower and excluded upper
       masks from column.h. Gather live lanes and reduce in a local result.
       Publish only after all calls and computation succeed. */
    (void)snapshot; (void)lo; (void)hi; (void)mode; (void)out;
    return DB_INVALID;
}

DbStatus db_app_analytics(const DbApp *app, int lo, int hi,
                          DbColumnMode mode, DbAnalyticsResult *out) {
    /* TODO: take a new owned snapshot on each invocation. */
    (void)app; (void)lo; (void)hi; (void)mode; (void)out;
    return DB_INVALID;
}
