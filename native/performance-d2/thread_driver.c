#ifdef PERF_THREADS_CLOCK
#define _POSIX_C_SOURCE 200809L
#endif
#include <stdbool.h>
#include <stdint.h>
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <pthread.h>
#ifdef PERF_THREADS_CLOCK
#include <time.h>
#endif
enum { MAX_WORKERS=8, MAX_ITEMS=100000 };
typedef struct { pthread_mutex_t mutex; uint64_t total; bool locked; } Shared;
typedef struct { size_t start,end,visits; uint64_t sum; Shared *shared; } Worker;

static void *work(void *arg) {
    Worker *w=arg;
    for(size_t k=w->start;k<w->end;++k){
        uint64_t value=(uint64_t)k+1;
        w->sum+=value; ++w->visits;
        if(w->shared->locked){
            /* A failed mutex operation cannot publish a result. Terminate
               this test process rather than leave other workers blocked. */
            if(pthread_mutex_lock(&w->shared->mutex)!=0)exit(3);
            w->shared->total+=value;
            if(pthread_mutex_unlock(&w->shared->mutex)!=0)exit(3);
        }
    }
    return NULL;
}
static bool partition(size_t n,size_t p,size_t i,Worker *out,Shared *shared){
    if(n>MAX_ITEMS||!p||p>MAX_WORKERS||i>=p)return false;
    size_t q=n/p,r=n%p,b=i*q+(i<r?i:r);
    *out=(Worker){b,b+q+(i<r),0,0,shared};
    return true;
}
#ifdef PERF_THREADS_CLOCK
static bool clock_ns(uint64_t *out){
    struct timespec t;
    if(clock_gettime(CLOCK_MONOTONIC,&t)!=0||t.tv_nsec<0||t.tv_nsec>=1000000000L)return false;
    uintmax_t sec=(uintmax_t)t.tv_sec;
    if(sec>(UINT64_MAX-(uint64_t)t.tv_nsec)/UINT64_C(1000000000))return false;
    *out=(uint64_t)sec*UINT64_C(1000000000)+(uint64_t)t.tv_nsec;
    return true;
}
#endif
static bool run(size_t n,size_t p,bool locked,size_t fail_after){
    if(!p||p>MAX_WORKERS||n>MAX_ITEMS)return false;
    Shared s; s.total=0;s.locked=locked;
    Worker workers[MAX_WORKERS];pthread_t threads[MAX_WORKERS];
    size_t started=0;
#ifdef PERF_THREADS_CLOCK
    uint64_t begin,end;
    if(!clock_ns(&begin))return false;
#endif
    if(pthread_mutex_init(&s.mutex,NULL)!=0)return false;
    for(size_t i=0;i<p;++i){
        /* Explicit injected stop, separate from a real creation error. */
        if(i==fail_after||!partition(n,p,i,&workers[i],&s)||
           pthread_create(&threads[i],NULL,work,&workers[i])!=0)break;
        ++started;
    }
    /* Join every started worker before destruction or examining its result. */
    for(size_t i=0;i<started;++i)
        if(pthread_join(threads[i],NULL)!=0)exit(3);
    if(pthread_mutex_destroy(&s.mutex)!=0)exit(3);
    if(started!=p){printf("partial created=%zu joined=%zu\n",started,started);return false;}
    uint64_t total=0;size_t visits=0;
    for(size_t i=0;i<p;++i){total+=workers[i].sum;visits+=workers[i].visits;}
    if(locked&&s.total!=total)return false;
    if(!locked)s.total=total;
#ifdef PERF_THREADS_CLOCK
    if(!clock_ns(&end)||end<begin)return false;
#endif
    const char *mode=locked?"locked":"local";
    for(size_t i=0;i<p;++i){
        Worker w=workers[i];
        printf("%s n=%zu p=%zu worker=%zu range=%zu..%zu visits=%zu sum=%" PRIu64 "\n",
               mode,n,p,i,w.start,w.end,w.visits,w.sum);
    }
    printf("%s n=%zu p=%zu total visits=%zu sum=%" PRIu64,mode,n,p,visits,s.total);
#ifdef PERF_THREADS_CLOCK
    printf(" elapsed_ns=%" PRIu64,end-begin);
#endif
    putchar('\n');
    return true;
}
int main(void){
#ifdef PERF_THREADS_CLOCK
    /* Whole thread lifecycle, including mutex init/create/join/destroy. */
    for(size_t trial=0;trial<3;++trial)
        for(size_t k=0;k<2;++k)
            if(!run(MAX_ITEMS,4,(trial+k)%2!=0,4))return 1;
#else
    for(size_t mode=0;mode<2;++mode){
        bool locked=mode!=0;
        if(!run(23,4,locked,4)||!run(3,8,locked,8)||!run(0,4,locked,4))return 1;
    }
    if(run(23,0,false,0)||run(23,4,false,2))return 1;
    puts("invalid workers rejected; partial result not published");
#endif
    return 0;
}
