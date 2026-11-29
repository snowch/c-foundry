#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

typedef struct {
    pthread_mutex_t gate;
    pthread_barrier_t barrier;
    int value, increment;
    bool whole;
} Experiment;

void *update(void *arg) {
    Experiment *e = arg;
    int copy = 0;
    if (!e->whole) {
        CHECK(pthread_mutex_lock(&e->gate));
        copy = e->value;
        CHECK(pthread_mutex_unlock(&e->gate));
    }
    int result = pthread_barrier_wait(&e->barrier);
    if (result != 0 && result != PTHREAD_BARRIER_SERIAL_THREAD) exit(1);
    CHECK(pthread_mutex_lock(&e->gate));
    if (e->whole) e->value += e->increment;
    else e->value = copy + e->increment;
    CHECK(pthread_mutex_unlock(&e->gate));
    return NULL;
}

int run_updates(bool whole, int increment) {
    Experiment e;
    e.value = 0; e.increment = increment; e.whole = whole;
    CHECK(pthread_mutex_init(&e.gate, NULL));
    CHECK(pthread_barrier_init(&e.barrier, NULL, 2));
    pthread_t a, b;
    CHECK(pthread_create(&a, NULL, update, &e));
    CHECK(pthread_create(&b, NULL, update, &e));
    CHECK(pthread_join(a, NULL));
    CHECK(pthread_join(b, NULL));
    int final = e.value;
    CHECK(pthread_barrier_destroy(&e.barrier));
    CHECK(pthread_mutex_destroy(&e.gate));
    return final;
}

int main(void) {
    int increment = 1;
    int split = run_updates(false, increment);
    int whole = run_updates(true, increment);
    printf("separate=%d whole=%d expected=%d\n", split, whole, 2 * increment);
    return 0;
}
