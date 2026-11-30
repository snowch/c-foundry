#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>

unsigned increment(_Atomic unsigned *counter);
void publish(_Atomic unsigned *ready, unsigned *payload, unsigned value);
unsigned observe(_Atomic unsigned *ready, const unsigned *payload);

struct work { _Atomic unsigned *counter; unsigned count; };
static void *worker(void *arg) {
    struct work *w = arg;
    for (unsigned i = 0; i < w->count; ++i) increment(w->counter);
    return NULL;
}
static void check(int error) {
    if (error) { fprintf(stderr, "pthread error=%d\n", error); exit(EXIT_FAILURE); }
}
int main(void) {
    _Atomic unsigned totals[2];
    atomic_init(&totals[0], 0u);
    atomic_init(&totals[1], 0u);
    struct work jobs[] = {{&totals[0], 3u}, {&totals[1], 3u}};
    pthread_t workers[2];
    for (unsigned i = 0; i < 2; ++i) check(pthread_create(&workers[i], NULL, worker, &jobs[i]));
    for (unsigned i = 0; i < 2; ++i) check(pthread_join(workers[i], NULL));
    unsigned a = atomic_load_explicit(&totals[0], memory_order_relaxed);
    unsigned b = atomic_load_explicit(&totals[1], memory_order_relaxed);
    _Atomic unsigned ready;
    atomic_init(&ready, 0u);
    unsigned payload = 0u;
    unsigned before = observe(&ready, &payload);
    publish(&ready, &payload, 42u);
    printf("totals=%u,%u before=%u after=%u\n", a, b, before, observe(&ready, &payload));
    return 0;
}
