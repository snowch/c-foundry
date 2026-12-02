#include "app.h"

void db_app_init(DbApp *app)
{
    db_init(&app->table);
}

DbStatus db_app_sql(DbApp *app, const char *text, DbRow *out)
{
    if (!app) return DB_INVALID;
    DbQuery query;
    DbStatus status = db_parse(text, &query);
    if (status != DB_OK) return status;
    return db_execute(&app->table, &query, out);
}

DbAppRangeStatus db_app_range(const DbApp *app, int lo, int hi,
                              DbPlanMode mode, DbAppRangeResult *out)
{
    if (!app || !out || lo <= 0 || hi < lo ||
        (mode != DB_PLAN_AUTO && mode != DB_PLAN_SCAN && mode != DB_PLAN_INDEX))
        return (DbAppRangeStatus){APP_RANGE_ARGUMENT, PAGER_OK, DB_INVALID};
    DbPager pager;
    DbPageStatus packed = db_pack_pages(&app->table, &pager);
    if (packed != PAGER_OK)
        return (DbAppRangeStatus){APP_RANGE_PACK, packed, DB_OK};
    DbIndex index;
    DbStatus status = db_index_build(&pager, &index);
    if (status != DB_OK)
        return (DbAppRangeStatus){APP_RANGE_INDEX, PAGER_OK, status};
    DbPlan plan;
    status = db_plan_create(&index, lo, hi, mode, &plan);
    if (status != DB_OK)
        return (DbAppRangeStatus){APP_RANGE_PLAN, PAGER_OK, status};
    DbAppRangeResult next = {0};
    status = db_plan_execute(&plan, &index, &next.rows, &next.counts);
    if (status != DB_OK)
        return (DbAppRangeStatus){APP_RANGE_EXECUTE, PAGER_OK, status};
    next.method = plan.method;
    next.scan_estimate = plan.scan_estimate;
    next.index_estimate = plan.index_estimate;
    *out = next;
    return (DbAppRangeStatus){APP_RANGE_DONE, PAGER_OK, DB_OK};
}

DbFileStatus db_app_save(const DbApp *app, const char *path)
{
    if (!app) return FILE_INVALID;
    return db_save(&app->table, path);
}

DbFileStatus db_app_load(DbApp *app, const char *path)
{
    if (!app) return FILE_INVALID;
    return db_load(&app->table, path);
}

DbRecoveryStatus db_app_recover(DbApp *app, const char *base,
                               const unsigned char *log, size_t length,
                               DbRecoveryResult *result)
{
    if (!app) return DB_RECOVERY_INVALID;
    return db_recover(&app->table, base, log, length, result);
}
