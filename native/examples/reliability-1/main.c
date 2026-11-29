#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <pthread.h>
#include <semaphore.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>

enum { WORKERS=4, PER_WORKER=1000 };
#define CHECK(call) do { int checked_status_=(call); if(checked_status_) { \
    fprintf(stderr,"thread error %d\n",checked_status_); exit(EXIT_FAILURE); } } while(0)
static pthread_mutex_t service_lock=PTHREAD_MUTEX_INITIALIZER;
static atomic_uint busy_attempts;
static unsigned processed;
static sem_t observed_busy;

static void *requests(void *unused) {
    (void)unused;
    for(unsigned i=0;i<PER_WORKER;++i) {
        int try_status=pthread_mutex_trylock(&service_lock);
        if(try_status==EBUSY) {
            atomic_fetch_add(&busy_attempts,1);
            CHECK(pthread_mutex_lock(&service_lock));
        } else CHECK(try_status);
        ++processed;
        CHECK(pthread_mutex_unlock(&service_lock));
    }
    return NULL;
}
static void *forced_request(void *unused) {
    (void)unused;
    /* The coordinator owns the lock until the attempt has been observed. */
    int try_status=pthread_mutex_trylock(&service_lock);
    if(try_status!=EBUSY) exit(EXIT_FAILURE);
    atomic_fetch_add(&busy_attempts,1);
    if(sem_post(&observed_busy)!=0) exit(EXIT_FAILURE);
    CHECK(pthread_mutex_lock(&service_lock));
    ++processed;
    CHECK(pthread_mutex_unlock(&service_lock));
    return NULL;
}
int main(void) {
    atomic_init(&busy_attempts,0);
    if(sem_init(&observed_busy,0,0)!=0) return 1;
    pthread_t worker;
    CHECK(pthread_mutex_lock(&service_lock));
    CHECK(pthread_create(&worker,NULL,forced_request,NULL));
    int status;
    do { status=sem_wait(&observed_busy); } while(status==-1 && errno==EINTR);
    if(status!=0) return 1;
    CHECK(pthread_mutex_unlock(&service_lock));
    CHECK(pthread_join(worker,NULL));
    if(sem_destroy(&observed_busy)!=0) return 1;
    if(processed!=1 || atomic_load(&busy_attempts)!=1) return 1;
    printf("controlled_requests=%u controlled_busy=%u\n",processed,atomic_load(&busy_attempts));
    processed=0; atomic_store(&busy_attempts,0);
    pthread_t workers[WORKERS];
    for(unsigned i=0;i<WORKERS;++i) CHECK(pthread_create(&workers[i],NULL,requests,NULL));
    for(unsigned i=0;i<WORKERS;++i) CHECK(pthread_join(workers[i],NULL));
    unsigned busy=atomic_load(&busy_attempts);
    if(processed!=WORKERS*PER_WORKER || busy>processed) return 1;
    printf("requests=%u busy_bounded=%d\n",processed,busy<=processed);
    fprintf(stderr,"observed_busy_attempts=%u\n",busy);
    CHECK(pthread_mutex_destroy(&service_lock));
    return 0;
}
