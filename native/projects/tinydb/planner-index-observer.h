#ifndef TINYDB_PLANNER_INDEX_OBSERVER_H
#define TINYDB_PLANNER_INDEX_OBSERVER_H
#include "index.h"

/* Test-only observation of calls entering the real index API from the planner. */
typedef struct {
    size_t find_calls, range_calls;
    int lo, hi;
} PlannerIndexObservation;

void planner_index_observation_reset(void);
PlannerIndexObservation planner_index_observation(void);
#endif
