#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdatomic.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

typedef struct {
    atomic_uint total;
    unsigned increments;
    memory_order order;
} CounterRun;

void *increment_counter(void *arg) {
    CounterRun *run = arg;
    for (unsigned i = 0; i < run->increments; ++i)
        atomic_fetch_add_explicit(&run->total, 1, run->order);
    return NULL;
}

unsigned joined_counter(memory_order order, unsigned increments) {
    CounterRun run;
    atomic_init(&run.total, 0);
    run.increments = increments;
    run.order = order;
    pthread_t threads[4];
    for (unsigned i = 0; i < 4; ++i)
        CHECK(pthread_create(&threads[i], NULL, increment_counter, &run));
    for (unsigned i = 0; i < 4; ++i)
        CHECK(pthread_join(threads[i], NULL));
    return atomic_load_explicit(&run.total, memory_order_relaxed);
}

typedef struct {
    atomic_uint total;
    pthread_barrier_t barrier;
    bool rmw;
} PairRun;
typedef struct { PairRun *run; unsigned previous; } PairJob;

void *pair_worker(void *arg) {
    PairJob *job=arg; PairRun *run=job->run;
    unsigned old=0;
    if(!run->rmw) old=atomic_load_explicit(&run->total,memory_order_relaxed);
    int result=pthread_barrier_wait(&run->barrier);
    if(result!=0 && result!=PTHREAD_BARRIER_SERIAL_THREAD) exit(1);
    if(run->rmw) old=atomic_fetch_add_explicit(&run->total,1,memory_order_relaxed);
    else atomic_store_explicit(&run->total,old+1,memory_order_relaxed);
    job->previous=old;
    return NULL;
}
void compare_pair(bool rmw) {
    PairRun run; atomic_init(&run.total,0); run.rmw=rmw;
    CHECK(pthread_barrier_init(&run.barrier,NULL,2));
    PairJob jobs[]={{&run,99},{&run,99}};
    pthread_t a,b;
    CHECK(pthread_create(&a,NULL,pair_worker,&jobs[0]));
    CHECK(pthread_create(&b,NULL,pair_worker,&jobs[1]));
    CHECK(pthread_join(a,NULL)); CHECK(pthread_join(b,NULL));
    unsigned lo=jobs[0].previous,hi=jobs[1].previous;
    if(lo>hi){unsigned swap=lo;lo=hi;hi=swap;}
    printf("%s_total=%u %s=%u,%u\n",rmw?"rmw":"separate",
           atomic_load_explicit(&run.total,memory_order_relaxed),
           rmw?"rmw_previous":"separate_loaded",lo,hi);
    CHECK(pthread_barrier_destroy(&run.barrier));
}

int main(void) {
    unsigned each = 1000;
    unsigned relaxed = joined_counter(memory_order_relaxed, each);
    unsigned sequential = joined_counter(memory_order_seq_cst, each);
    printf("relaxed_total=%u seq_cst_total=%u expected=%u\n", relaxed, sequential, 4 * each);
    compare_pair(false);
    compare_pair(true);
    return 0;
}
