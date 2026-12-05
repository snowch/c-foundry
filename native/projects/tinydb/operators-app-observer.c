#include "operators-app-observer.h"
/* Include chosen actual learner/reference files once in separate adapter
 * translation units. The build selects their directory before headers. */
#define db_app_range operators_real_range
#include <app.c>
#undef db_app_range
static OperatorsObservation observed;
static OperatorsFault failure;

void operators_observe_reset(OperatorsFault fault) {
    observed=(OperatorsObservation){0};
    failure=fault;
}
OperatorsObservation operators_observation(void) { return observed; }

DbAppRangeStatus db_app_range(const DbApp *app, int lo, int hi,
                              DbPlanMode mode, DbAppRangeResult *out) {
    ++observed.range_calls;
    observed.id_lo=lo; observed.id_hi=hi; observed.id_mode=mode;
    if (failure==OBSERVE_RANGE_FAILURE)
        return (DbAppRangeStatus){APP_RANGE_PACK,PAGER_FULL,DB_OK};
    return operators_real_range(app,lo,hi,mode,out);
}

/* Same test translation unit; avoid duplicate internal static helper names
 * by compiling analytics separately with its public entry renamed. */
DbStatus operators_real_analytics(const DbApp *,int,int,DbColumnMode,DbAnalyticsResult *);
DbStatus db_app_analytics(const DbApp *app, int lo, int hi,
                          DbColumnMode mode, DbAnalyticsResult *out) {
    ++observed.score_calls;
    observed.score_lo=lo; observed.score_hi=hi; observed.score_mode=mode;
    if (failure==OBSERVE_SCORE_FAILURE) return DB_NOT_FOUND;
    DbStatus status=operators_real_analytics(app,lo,hi,mode,out);
    if (status==DB_OK && out->count) {
        if (failure==OBSERVE_SCORE_BAD_INDEX) out->indices[0]=DB_CAPACITY;
        if (failure==OBSERVE_SCORE_WRONG_ID) out->ids[0]=0;
    }
    return status;
}
