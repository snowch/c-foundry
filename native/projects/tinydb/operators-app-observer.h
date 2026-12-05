#ifndef TINYDB_OPERATORS_APP_OBSERVER_H
#define TINYDB_OPERATORS_APP_OBSERVER_H
#include "operators.h"
/* Test-only forwarding to actual selected app.c and analytics.c. */
typedef struct {
    size_t range_calls, score_calls;
    int id_lo,id_hi,score_lo,score_hi;
    DbPlanMode id_mode;
    DbColumnMode score_mode;
} OperatorsObservation;
typedef enum {
    OBSERVE_NORMAL, OBSERVE_RANGE_FAILURE, OBSERVE_SCORE_FAILURE,
    OBSERVE_SCORE_BAD_INDEX, OBSERVE_SCORE_WRONG_ID
} OperatorsFault;
void operators_observe_reset(OperatorsFault fault);
OperatorsObservation operators_observation(void);
#endif
