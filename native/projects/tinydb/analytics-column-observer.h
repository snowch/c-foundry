#ifndef TINYDB_ANALYTICS_COLUMN_OBSERVER_H
#define TINYDB_ANALYTICS_COLUMN_OBSERVER_H
#include "column.h"

/* Test-only observation of the actual collaborator; never a production API.
 * Fail the given one-based call with DB_INVALID before invoking it. Zero
 * disables failure injection. */
typedef struct {
    size_t calls;
    int thresholds[2];
    DbColumnMode modes[2];
    DbColumnPath paths[2];
} AnalyticsColumnObservation;
void analytics_column_reset(size_t fail_call);
AnalyticsColumnObservation analytics_column_observation(void);
#endif
