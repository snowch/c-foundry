/* Compile the actual selected coordinator once; observe safe outer calls.
 * Counter updates may occur in workers, so each is atomic. No worker
 * uses a shared non-atomic observation field. */
#include "coordinator.h"
#include "coordinator-test-hooks.h"
#include <pthread.h>
#include <stdlib.h>
#include <stdatomic.h>
#include <errno.h>

#define COUNTERS(X) X(alloc_attempts) X(allocations) X(frees) X(mutex_attempts) X(mutex_initializations) X(mutex_destroys) X(cond_attempts) X(cond_initializations) X(cond_destroys) X(create_attempts) X(creates) X(joins) X(lock_attempts) X(analytics_calls) X(analytics_rows) X(auto_calls) X(portable_calls) X(txn_calls)
#define DECLARE(n) static atomic_size_t n;
COUNTERS(DECLARE)
#undef DECLARE
static F3Fault selected_fault;
static size_t fail_at;
void f3_reset(F3Fault fault,size_t fail_call) {
#define CLEAR(n) atomic_store(&n,0);
    COUNTERS(CLEAR)
#undef CLEAR
    selected_fault=fault;fail_at=fail_call;
}
F3Observation f3_observation(void) {
    F3Observation result={0};
#define LOAD(n) result.n=atomic_load(&n);
    COUNTERS(LOAD)
#undef LOAD
    return result;
}
static bool inject(F3Fault kind,size_t attempt) {return kind==selected_fault && attempt==fail_at;}
void *f3_malloc(size_t n) {
    if(inject(F3_ALLOC,atomic_fetch_add(&alloc_attempts,1)+1))return NULL;
    void *p=malloc(n);if(p)atomic_fetch_add(&allocations,1);return p;
}
void *f3_calloc(size_t n,size_t size) {
    if(inject(F3_ALLOC,atomic_fetch_add(&alloc_attempts,1)+1))return NULL;
    void *p=calloc(n,size);if(p)atomic_fetch_add(&allocations,1);return p;
}
void f3_free(void *p) {if(p)atomic_fetch_add(&frees,1);free(p);}
int f3_mutex_init(pthread_mutex_t *m,const pthread_mutexattr_t *a) {
    if(inject(F3_MUTEX_INIT,atomic_fetch_add(&mutex_attempts,1)+1))return EAGAIN;
    int rc=pthread_mutex_init(m,a);if(!rc)atomic_fetch_add(&mutex_initializations,1);return rc;
}
int f3_mutex_destroy(pthread_mutex_t *m) {
    int rc=pthread_mutex_destroy(m);if(!rc)atomic_fetch_add(&mutex_destroys,1);return rc;
}
int f3_cond_init(pthread_cond_t *c,const pthread_condattr_t *a) {
    if(inject(F3_COND_INIT,atomic_fetch_add(&cond_attempts,1)+1))return EAGAIN;
    int rc=pthread_cond_init(c,a);if(!rc)atomic_fetch_add(&cond_initializations,1);return rc;
}
int f3_cond_destroy(pthread_cond_t *c) {
    int rc=pthread_cond_destroy(c);if(!rc)atomic_fetch_add(&cond_destroys,1);return rc;
}
int f3_create(pthread_t *t,const pthread_attr_t *a,void *(*fn)(void *),void *arg) {
    if(inject(F3_CREATE,atomic_fetch_add(&create_attempts,1)+1))return EAGAIN;
    int rc=pthread_create(t,a,fn,arg);if(!rc)atomic_fetch_add(&creates,1);return rc;
}
int f3_join(pthread_t t,void **result) {
    int rc=pthread_join(t,result);if(!rc)atomic_fetch_add(&joins,1);return rc;
}
int f3_lock(pthread_mutex_t *m) {
    if(inject(F3_LOCK,atomic_fetch_add(&lock_attempts,1)+1))return EBUSY;
    return pthread_mutex_lock(m);
}
DbStatus f3_analytics(const DbColumnSnapshot *snapshot,int lo,int hi,DbColumnMode mode,DbAnalyticsResult *out) {
    size_t call=atomic_fetch_add(&analytics_calls,1)+1;
    atomic_fetch_add(&analytics_rows,snapshot->count);
    if(mode==DB_COLUMN_AUTO)atomic_fetch_add(&auto_calls,1);
    if(mode==DB_COLUMN_PORTABLE)atomic_fetch_add(&portable_calls,1);
    if(inject(F3_ANALYTICS,call))return DB_INVALID;
    return db_column_analytics(snapshot,lo,hi,mode,out);
}
DbStatus f3_apply(DbVersionedApp *state,const DbTransaction *request,uintmax_t *generation) {
    atomic_fetch_add(&txn_calls,1);return db_txn_apply(state,request,generation);
}
#define malloc f3_malloc
#define calloc f3_calloc
#define free f3_free
#define pthread_mutex_init f3_mutex_init
#define pthread_mutex_destroy f3_mutex_destroy
#define pthread_cond_init f3_cond_init
#define pthread_cond_destroy f3_cond_destroy
#define pthread_create f3_create
#define pthread_join f3_join
#define pthread_mutex_lock f3_lock
#define db_column_analytics f3_analytics
#define db_txn_apply f3_apply
#include <coordinator.c>
#undef malloc
#undef calloc
#undef free
#undef pthread_mutex_init
#undef pthread_mutex_destroy
#undef pthread_cond_init
#undef pthread_cond_destroy
#undef pthread_create
#undef pthread_join
#undef pthread_mutex_lock
#undef db_column_analytics
#undef db_txn_apply
