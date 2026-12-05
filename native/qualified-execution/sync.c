#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

static pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;
static int count, total;

static void checked(int rc) {
    if (rc) exit(EXIT_FAILURE);
}
static void *worker(void *arg) {
    const int value = *(const int *)arg;
    for (int i = 0; i < 10; ++i) {
        checked(pthread_mutex_lock(&mutex));
        ++count;
        total += value;
        checked(pthread_mutex_unlock(&mutex));
    }
    return NULL;
}
int main(void) {
    pthread_t a, b;
    const int first = 3, second = 7;
    checked(pthread_create(&a, NULL, worker, (void *)&first));
    checked(pthread_create(&b, NULL, worker, (void *)&second));
    checked(pthread_join(a, NULL));
    checked(pthread_join(b, NULL));
    printf("count=%d total=%d\n", count, total);
    checked(pthread_mutex_destroy(&mutex));
    return 0;
}
