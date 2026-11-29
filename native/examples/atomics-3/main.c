#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdatomic.h>
#include <sched.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

atomic_bool ready;
typedef struct { int value, twice; } Payload;
Payload payload;

void *publish_payload(void *unused) {
    (void)unused;
    payload.value = 42;
    payload.twice = payload.value * 2;
    atomic_store_explicit(&ready, true, memory_order_release);
    return NULL;
}
int main(void) {
    atomic_init(&ready, false);
    pthread_t writer;
    CHECK(pthread_create(&writer, NULL, publish_payload, NULL));
    while (!atomic_load_explicit(&ready, memory_order_acquire))
        sched_yield();
    int value = payload.value, twice = payload.twice;
    CHECK(pthread_join(writer, NULL));
    printf("published=%d twice=%d\n", value, twice);
    return 0;
}
