#ifndef CF_ADMISSION_H
#define CF_ADMISSION_H
#include "queue.h"
#include <time.h>
typedef enum { ADMITTED, FULL, CLOSED, TIMED_OUT } Admission;
Admission try_admit(WorkQueue *q, int value);
Admission admit_until(WorkQueue *q, int value, const struct timespec *deadline);
#endif
