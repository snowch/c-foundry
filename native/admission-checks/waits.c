#define _POSIX_C_SOURCE 200809L
#include "admission.h"
#include <stdlib.h>
#include <errno.h>
#include <semaphore.h>
#include <stdio.h>

/* Test-only observer records the actual timed-wait entry with the queue lock held. */
#define REQUIRE(condition) do { if(!(condition)){fprintf(stderr,"check failed at line %d\n",__LINE__);exit(1);} } while(0)
static sem_t waiting;
int observed_timedwait(pthread_cond_t *c,pthread_mutex_t *m,const struct timespec *deadline){
    REQUIRE(sem_post(&waiting)==0);
    return pthread_cond_timedwait(c,m,deadline);
}
typedef struct { WorkQueue *q; struct timespec deadline; Admission status; } Call;
static void *worker(void *p){
    Call *c=p; c->status=admit_until(c->q,99,&c->deadline);return NULL;
}
static void one(bool close_first){
    WorkQueue q; init_work(&q);
    for(int i=1;i<=WORK_CAP;++i)REQUIRE(offer_work(&q,i));
    Call c={.q=&q,.status=FULL};
    REQUIRE(clock_gettime(CLOCK_REALTIME,&c.deadline)==0);
    c.deadline.tv_sec+=20;
    REQUIRE(sem_init(&waiting,0,0)==0);
    pthread_t t;REQUIRE(pthread_create(&t,NULL,worker,&c)==0);
    int status;do{status=sem_wait(&waiting);}while(status!=0&&errno==EINTR);REQUIRE(status==0);
    int out=77;
    if(close_first)close_work(&q);else REQUIRE(take_work(&q,&out)&&out==1);
    REQUIRE(pthread_join(t,NULL)==0);
    REQUIRE(c.status==(close_first?CLOSED:ADMITTED));
    close_work(&q);
    for(int i=close_first?1:2;i<=WORK_CAP;++i)REQUIRE(take_work(&q,&out)&&out==i);
    if(!close_first)REQUIRE(take_work(&q,&out)&&out==99);
    out=77;REQUIRE(!take_work(&q,&out)&&out==77);
    destroy_work(&q);REQUIRE(sem_destroy(&waiting)==0);
}
int main(void){for(int i=0;i<50;++i){one(true);one(false);}printf("PASS capacity %d: 50 close and 50 available-space timed waits\n",WORK_CAP);return 0;}
