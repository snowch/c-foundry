#include "planner-index-observer.h"

/*
 * Test-only adapter: project.py selects the learner or separate reference
 * directory before the normal header directory. Compile that actual index.c
 * once here with its two entry names renamed, then forward from the public
 * names. Calls within index.c are not outer planner calls. No production
 * API or earlier index test changes, and no compiler-specific link wrapping.
 */
#define db_index_find planner_observed_real_find
#define db_index_range planner_observed_real_range
#include <index.c>
#undef db_index_find
#undef db_index_range

static PlannerIndexObservation calls;

void planner_index_observation_reset(void) {
    calls = (PlannerIndexObservation){0};
}

PlannerIndexObservation planner_index_observation(void) {
    return calls;
}

DbStatus db_index_find(const DbIndex *index, int key, DbRow *out) {
    ++calls.find_calls;
    calls.lo = key;
    calls.hi = key;
    return planner_observed_real_find(index, key, out);
}

DbStatus db_index_range(const DbIndex *index, int lo, int hi, DbIndexRows *out) {
    ++calls.range_calls;
    calls.lo = lo;
    calls.hi = hi;
    return planner_observed_real_range(index, lo, hi, out);
}
