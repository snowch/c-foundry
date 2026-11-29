#include "admission.h"
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

/* Both policies share the same queue mutex and ring contract. */
static Admission admit_locked(WorkQueue *q, int value) {
    if (q->closed) return CLOSED;
    if (q->count == WORK_CAP) return FULL;
    q->data[(q->head + q->count) % WORK_CAP] = value;
    ++q->count;
    CHECK(pthread_cond_signal(&q->ready));
    return ADMITTED;
}
Admission try_admit(WorkQueue *q, int value) {
    CHECK(pthread_mutex_lock(&q->lock));
    Admission status = admit_locked(q,value);
    CHECK(pthread_mutex_unlock(&q->lock));
    return status;
}
Admission admit_until(WorkQueue *q, int value, const struct timespec *deadline) {
    CHECK(pthread_mutex_lock(&q->lock));
    while (q->count == WORK_CAP && !q->closed) {
        int error = pthread_cond_timedwait(&q->space,&q->lock,deadline);
        if (error == ETIMEDOUT) {
            if (!q->closed && q->count == WORK_CAP) {
                CHECK(pthread_mutex_unlock(&q->lock));
                return TIMED_OUT;
            }
        } else CHECK(error);
    }
    Admission status = admit_locked(q,value);
    CHECK(pthread_mutex_unlock(&q->lock));
    return status;
}
