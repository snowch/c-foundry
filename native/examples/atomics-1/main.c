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

int main(void) {
    unsigned each = 1000;
    unsigned relaxed = joined_counter(memory_order_relaxed, each);
    unsigned sequential = joined_counter(memory_order_seq_cst, each);
    printf("relaxed_total=%u seq_cst_total=%u expected=%u\n", relaxed, sequential, 4 * each);
    return 0;
}
