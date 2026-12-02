#ifndef TINYDB_APP_H
#define TINYDB_APP_H

#include "query.h"
#include "planner.h"
#include "recovery.h"

/* A single initialized logical table. No persistent plan, page locator or
 * borrowed row belongs to the application. */
typedef struct { DbTable table; } DbApp;

typedef enum {
    APP_RANGE_DONE, APP_RANGE_ARGUMENT, APP_RANGE_PACK,
    APP_RANGE_INDEX, APP_RANGE_PLAN, APP_RANGE_EXECUTE
} DbAppRangePhase;
typedef struct {
    DbAppRangePhase phase;
    DbPageStatus page_status;
    DbStatus db_status;
} DbAppRangeStatus;
typedef struct {
    DbIndexRows rows;
    DbPlanMode method;
    size_t scan_estimate, index_estimate;
    DbPlanCounts counts;
} DbAppRangeResult;

/* All nonnull objects have valid storage; inputs, application and outputs
 * are separate. Initialize with db_app_init before all other actions. */
void db_app_init(DbApp *app);

/* Only existing complete SQL INSERT/SELECT statements. Preserve parser and
 * executor status. The output row is unchanged on INSERT and all failures;
 * SELECT requires a separate caller-owned output. */
DbStatus db_app_sql(DbApp *app, const char *text, DbRow *out);

/* Rebuild a new pager/index/plan for the current table on every action.
 * Return copied sorted rows and independent proxy counts, not timings.
 * Failure leaves out unchanged. APP_RANGE_PACK carries page_status; the
 * INDEX/PLAN/EXECUTE phases carry db_status. Other fields are OK except
 * invalid arguments carry DB_INVALID. APP_RANGE_DONE indicates success. */
DbAppRangeStatus db_app_range(const DbApp *app, int lo, int hi,
                              DbPlanMode mode, DbAppRangeResult *out);

/* Distinct file/recovery status domains. Save can leave partial file bytes
 * on failure; close is not durability. Load/recover use accepted policies:
 * only successful load or OK/SHORT_TAIL/OPEN_TAIL recovery publishes rows,
 * and failures preserve the logical table and separate recovery result. */
DbFileStatus db_app_save(const DbApp *app, const char *path);
DbFileStatus db_app_load(DbApp *app, const char *path);
DbRecoveryStatus db_app_recover(DbApp *app, const char *base,
                               const unsigned char *log, size_t length,
                               DbRecoveryResult *result);
#endif
