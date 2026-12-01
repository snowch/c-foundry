#include "planner.h"

DbStatus db_plan_create(const DbIndex *index, int lo, int hi,
                        DbPlanMode mode, DbPlan *out) {
    /* TODO: validate/decode the snapshot, estimate both paths, choose the
     * method and commit a plan with the snapshot's own value copy. */
    (void)index; (void)lo; (void)hi; (void)mode; (void)out;
    return DB_INVALID;
}

DbStatus db_plan_execute(const DbPlan *plan, const DbIndex *index,
                         DbIndexRows *out, DbPlanCounts *counts) {
    /* TODO: validate the matching snapshot, execute the chosen access path,
     * order copied results and publish both outputs after success. */
    (void)plan; (void)index; (void)out; (void)counts;
    return DB_INVALID;
}
