#ifndef TINYDB_COORDINATOR_TEST_HOOKS_H
#define TINYDB_COORDINATOR_TEST_HOOKS_H
#include <stddef.h>

/* Test adapter, not a production service interface. Configure/reset only
 * with no live worker and no in-flight call. A selected injected call
 * fails before acquiring a resource; never fake an actual join failure. */
typedef enum { F3_NONE, F3_ALLOC, F3_MUTEX_INIT, F3_COND_INIT, F3_CREATE, F3_LOCK, F3_ANALYTICS } F3Fault;
typedef struct {
    size_t alloc_attempts, allocations, frees;
    size_t mutex_attempts, mutex_initializations, mutex_destroys;
    size_t cond_attempts, cond_initializations, cond_destroys;
    size_t create_attempts, creates, joins, lock_attempts;
    size_t analytics_calls, analytics_rows, auto_calls, portable_calls, txn_calls;
} F3Observation;
void f3_reset(F3Fault fault,size_t fail_call);
F3Observation f3_observation(void);
#endif
