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
    atomic_uint x, y;
    unsigned read_a, read_b;
} Trial;

void *worker_a(void *arg) {
    Trial *t = arg;
    atomic_store(&t->x, 1);
    t->read_a = atomic_load(&t->y);
    return NULL;
}
void *worker_b(void *arg) {
    Trial *t = arg;
    atomic_store(&t->y, 1);
    t->read_b = atomic_load(&t->x);
    return NULL;
}
int main(void) {
    atomic_uint state;
    atomic_init(&state, 0);
    unsigned previous = atomic_exchange(&state, 7);
    printf("previous=%u current=%u\n", previous, atomic_load(&state));

    unsigned trials = 40, both_zero = 0;
    for (unsigned i = 0; i < trials; ++i) {
        Trial t;
        atomic_init(&t.x, 0); atomic_init(&t.y, 0);
        t.read_a = t.read_b = 99;
        pthread_t a, b;
        CHECK(pthread_create(&a, NULL, worker_a, &t));
        CHECK(pthread_create(&b, NULL, worker_b, &t));
        CHECK(pthread_join(a, NULL));
        CHECK(pthread_join(b, NULL));
        if (t.read_a > 1 || t.read_b > 1) return 1;
        if (t.read_a == 0 && t.read_b == 0) ++both_zero;
    }
    printf("sc_trials=%u both_zero=%u\n", trials, both_zero);
    return both_zero != 0;
}
