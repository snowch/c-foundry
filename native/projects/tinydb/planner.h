#ifndef TINYDB_PLANNER_H
#define TINYDB_PLANNER_H
#include "index.h"

typedef enum { DB_PLAN_AUTO, DB_PLAN_SCAN, DB_PLAN_INDEX } DbPlanMode;
typedef struct {
    DbPlanMode method;
    int lo, hi;
    size_t scan_estimate, index_estimate;
    DbPager snapshot;
} DbPlan;
typedef struct {
    size_t scan_rows, index_calls, rows_returned;
} DbPlanCounts;

/* Plan a positive inclusive interval against a successfully built immutable
 * index. AUTO chooses the lower documented proxy, with scan on a tie.
 * Own the active snapshot bytes. Failure preserves the separate output. */
DbStatus db_plan_create(const DbIndex *index, int lo, int hi,
                        DbPlanMode mode, DbPlan *out);

/* Execute a successful immutable plan against its original snapshot.
 * Reject a changed snapshot. Return ordered copies, covering an empty set
 * with DB_OK. Both separate outputs are unchanged on failure.
 * Counts describe outer scan rows and index API calls, not internal work. */
DbStatus db_plan_execute(const DbPlan *plan, const DbIndex *index,
                         DbIndexRows *out, DbPlanCounts *counts);
#endif
