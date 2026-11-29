/* Test-only linker wrapper. No invalid POSIX object or operation is used. */
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <pthread.h>
#include <stdatomic.h>
int __real_pthread_mutex_trylock(pthread_mutex_t *);
static atomic_uint calls;
int __wrap_pthread_mutex_trylock(pthread_mutex_t *lock) {
    /* The first call is the controlled busy attempt; inject on the first
       ordinary workload attempt after the controlled worker has joined. */
    unsigned call=atomic_fetch_add(&calls,1);
    if(call==1) return EINVAL;
    return __real_pthread_mutex_trylock(lock);
}
