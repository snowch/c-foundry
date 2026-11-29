#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

pthread_mutex_t gate = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t changed = PTHREAD_COND_INITIALIZER;
bool waiting, ready;
int payload, result;

void *consume_one(void *unused) {
    (void)unused;
    CHECK(pthread_mutex_lock(&gate));
    while (!ready) {
        waiting = true;
        CHECK(pthread_cond_broadcast(&changed));
        CHECK(pthread_cond_wait(&changed, &gate));
    }
    result = payload * 2;
    CHECK(pthread_mutex_unlock(&gate));
    return NULL;
}

int main(void) {
    pthread_t consumer;
    CHECK(pthread_create(&consumer, NULL, consume_one, NULL));
    CHECK(pthread_mutex_lock(&gate));
    while (!waiting) CHECK(pthread_cond_wait(&changed, &gate));
    payload = 21;
    ready = true;
    CHECK(pthread_cond_signal(&changed));
    CHECK(pthread_mutex_unlock(&gate));
    CHECK(pthread_join(consumer, NULL));
    printf("wait_entered=%d result=%d\n", waiting, result);
    CHECK(pthread_cond_destroy(&changed));
    CHECK(pthread_mutex_destroy(&gate));
    return 0;
}
