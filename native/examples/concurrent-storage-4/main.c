#define _POSIX_C_SOURCE 200809L
#include "queue.h"
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

enum { WORK_ITEMS = 8 };
typedef struct {
    WorkQueue *queue;
    int ids[WORK_ITEMS];
    size_t count;
    long total;
} Run;
void *produce(void *arg) {
    Run *run = arg;
    for (int i = 1; i <= WORK_ITEMS; ++i)
        if (!offer_work(run->queue, i)) return NULL;
    close_work(run->queue);
    close_work(run->queue);
    return NULL;
}
void *consume(void *arg) {
    Run *run = arg;
    int value;
    while (take_work(run->queue, &value)) {
        if (run->count == WORK_ITEMS) exit(1);
        run->ids[run->count++] = value;
        run->total += value;
    }
    return NULL;
}
bool cycle(void) {
    WorkQueue q; init_work(&q);
    Run run = {.queue = &q};
    pthread_t a, b;
    CHECK(pthread_create(&b, NULL, consume, &run));
    CHECK(pthread_create(&a, NULL, produce, &run));
    CHECK(pthread_join(a, NULL));
    CHECK(pthread_join(b, NULL));
    bool ok = run.count == WORK_ITEMS && run.total == 36;
    for (size_t i = 0; i < run.count; ++i)
        if (run.ids[i] != (int)i + 1) ok = false;
    int out = 77;
    if (offer_work(&q, 99) || take_work(&q, &out) || out != 77) ok = false;
    destroy_work(&q);
    return ok;
}
int main(void) {
    unsigned cycles = 20;
    for (unsigned run = 0; run < cycles; ++run)
        if (!cycle()) return 1;
    printf("%u start-drain-join cycles passed\n", cycles);
    return 0;
}
