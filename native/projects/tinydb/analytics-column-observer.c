#include "analytics-column-observer.h"

/* Compile the actual selected learner/reference column implementation once.
 * Rename its public filter so the test adapter can observe outer calls. */
#define db_column_filter analytics_observed_real_filter
#include <column.c>
#undef db_column_filter

static AnalyticsColumnObservation seen;
static size_t fail_at;

void analytics_column_reset(size_t fail_call) {
    seen = (AnalyticsColumnObservation){0};
    fail_at = fail_call;
}

AnalyticsColumnObservation analytics_column_observation(void) {
    return seen;
}

DbStatus db_column_filter(const DbColumnSnapshot *snapshot, int threshold,
                          DbColumnMode mode, DbColumnResult *out) {
    size_t i = seen.calls++;
    if (i < 2) {
        seen.thresholds[i] = threshold;
        seen.modes[i] = mode;
    }
    if (seen.calls == fail_at) return DB_INVALID;
    DbStatus status = analytics_observed_real_filter(snapshot, threshold, mode, out);
    if (status == DB_OK && i < 2) seen.paths[i] = out->path;
    return status;
}
