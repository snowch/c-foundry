#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

pthread_mutex_t first_lock = PTHREAD_MUTEX_INITIALIZER;
pthread_mutex_t second_lock = PTHREAD_MUTEX_INITIALIZER;
unsigned completed_work;

void *ordered_locks(void *unused) {
    (void)unused;
    CHECK(pthread_mutex_lock(&first_lock));
    CHECK(pthread_mutex_lock(&second_lock));
    ++completed_work;
    CHECK(pthread_mutex_unlock(&second_lock));
    CHECK(pthread_mutex_unlock(&first_lock));
    return NULL;
}

int main(void) {
    enum { WORKERS = 2 };
    pthread_t workers[WORKERS];
    for (int i = 0; i < WORKERS; ++i)
        CHECK(pthread_create(&workers[i], NULL, ordered_locks, NULL));
    for (int i = 0; i < WORKERS; ++i)
        CHECK(pthread_join(workers[i], NULL));
    printf("completed=%u\n", completed_work);
    CHECK(pthread_mutex_destroy(&first_lock));
    CHECK(pthread_mutex_destroy(&second_lock));
    return 0;
}
