#define _POSIX_C_SOURCE 200809L
#include "queue.h"
#include <errno.h>
#include <semaphore.h>
#include <stdio.h>
#include <stdlib.h>

#define REQUIRE(condition) do { \
    if (!(condition)) { fprintf(stderr, "check failed at line %d\n", __LINE__); exit(1); } \
} while (0)

/* Test-only observer: queue.c is compiled with its condition waits renamed
 * to observed_wait. Signal the test before calling the real condition wait.
 * The test's subsequent operation must acquire the queue's actual mutex. */
static sem_t entered;
int observed_wait(pthread_cond_t *cond, pthread_mutex_t *mutex) {
    REQUIRE(sem_post(&entered) == 0);
    return pthread_cond_wait(cond, mutex);
}
static void await_wait(void) {
    int status;
    do { status = sem_wait(&entered); } while (status != 0 && errno == EINTR);
    REQUIRE(status == 0);
}
typedef struct {
    WorkQueue *queue;
    bool take, ok;
    int value;
} Call;
static void *execute(void *arg) {
    Call *call = arg;
    call->ok = call->take ? take_work(call->queue, &call->value)
                         : offer_work(call->queue, call->value);
    return NULL;
}
static void verify(bool take, bool close_first) {
    WorkQueue q; init_work(&q);
    if (!take) for (int i = 1; i <= WORK_CAP; ++i)
        REQUIRE(offer_work(&q, i));

    REQUIRE(sem_init(&entered, 0, 0) == 0);
    Call call = {&q, take, false, take ? 77 : 99};
    pthread_t worker;
    REQUIRE(pthread_create(&worker, NULL, execute, &call) == 0);
    await_wait();

    if (close_first) {
        close_work(&q);
    } else if (take) {
        REQUIRE(offer_work(&q, 11));
    } else {
        int out = 77;
        REQUIRE(take_work(&q, &out) && out == 1);
    }
    REQUIRE(pthread_join(worker, NULL) == 0);
    REQUIRE(call.ok == !close_first);
    if (take) REQUIRE(call.value == (close_first ? 77 : 11));
    close_work(&q);

    if (!take) {
        int out = 77;
        for (int i = close_first ? 1 : 2; i <= WORK_CAP; ++i)
            REQUIRE(take_work(&q, &out) && out == i);
        if (!close_first) REQUIRE(take_work(&q, &out) && out == 99);
    }
    int sentinel = 77;
    REQUIRE(!take_work(&q, &sentinel) && sentinel == 77);
    REQUIRE(!offer_work(&q, 123));
    destroy_work(&q);
    REQUIRE(sem_destroy(&entered) == 0);
    printf("PASS %s wait: %s\n", take ? "empty consumer" : "full producer",
           close_first ? "close" : "predicate satisfied");
}
int main(void) {
    verify(true, true);
    verify(true, false);
    verify(false, true);
    verify(false, false);
    return 0;
}
