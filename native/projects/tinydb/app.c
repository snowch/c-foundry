#include "app.h"

void db_app_init(DbApp *app)
{
    db_init(&app->table);
}

DbStatus db_app_sql(DbApp *app, const char *text, DbRow *out)
{
    /* TODO: parse into a local query. Execute only successful parses. */
    (void)app; (void)text; (void)out;
    return DB_INVALID;
}

DbAppRangeStatus db_app_range(const DbApp *app, int lo, int hi,
                              DbPlanMode mode, DbAppRangeResult *out)
{
    /* TODO: pack current logical rows, build index, plan, execute into
     * temporary output, and publish the result only on complete success. */
    (void)app; (void)lo; (void)hi; (void)mode; (void)out;
    return (DbAppRangeStatus){APP_RANGE_ARGUMENT, PAGER_OK, DB_INVALID};
}

DbFileStatus db_app_save(const DbApp *app, const char *path)
{
    /* TODO: preserve actual persistence status. */
    (void)app; (void)path;
    return FILE_INVALID;
}

DbFileStatus db_app_load(DbApp *app, const char *path)
{
    /* TODO: let accepted load policy replace only on success. */
    (void)app; (void)path;
    return FILE_INVALID;
}

DbRecoveryStatus db_app_recover(DbApp *app, const char *base,
                               const unsigned char *log, size_t length,
                               DbRecoveryResult *result)
{
    /* TODO: delegate to recovery, preserving tail and error statuses. */
    (void)app; (void)base; (void)log; (void)length; (void)result;
    return DB_RECOVERY_INVALID;
}
