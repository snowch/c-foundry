#define _POSIX_C_SOURCE 200809L
#include "admission.h"
#include <stdlib.h>
#include <errno.h>
#include <semaphore.h>
#include <stdio.h>
#include <string.h>

/* Test-only observer records the actual timed-wait entry with the queue lock held. */
#define REQUIRE(condition) do { if(!(condition)){fprintf(stderr,"check failed at line %d\n",__LINE__);exit(1);} } while(0)
static sem_t waiting;
static bool inject_error;
int observed_timedwait(pthread_cond_t *c,pthread_mutex_t *m,const struct timespec *deadline){
    if(inject_error)return EINVAL;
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
    c.deadline.tv_sec+=120;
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
int main(int argc,char **argv){
    if(argc==2&&strcmp(argv[1],"--injected-error")==0){
        WorkQueue q;init_work(&q);
        for(int i=1;i<=WORK_CAP;++i)REQUIRE(offer_work(&q,i));
        struct timespec deadline;
        REQUIRE(clock_gettime(CLOCK_REALTIME,&deadline)==0);
        deadline.tv_sec+=120;
        /* The test wrapper returns EINVAL directly; no invalid POSIX call. */
        inject_error=true;
        (void)admit_until(&q,99,&deadline);
        fputs("FAIL admission unexpectedly returned\n",stderr);return 2;
    }
    unsigned long repetitions=50;
    if(argc==3&&strcmp(argv[1],"--repetitions")==0){
        char *end;errno=0;repetitions=strtoul(argv[2],&end,10);
        if(errno||end==argv[2]||*end||repetitions<1||repetitions>50)return 2;
    } else if(argc!=1)return 2;
    for(unsigned long i=0;i<repetitions;++i){one(true);one(false);}
    printf("PASS capacity %d: %lu close and %lu available-space timed waits\n",
           WORK_CAP,repetitions,repetitions);
    return 0;
}
