#define _POSIX_C_SOURCE 200809L
#include "queue.h"
#include <stdbool.h>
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
    long sum;
} Work;

void *produce(void *arg) {
    Work *w = arg;
    for (int i = 1; i <= WORK_ITEMS; ++i)
        if (!offer_work(w->queue, i)) return NULL;
    close_work(w->queue);
    return NULL;
}
void *consume(void *arg) {
    Work *w = arg;
    int value;
    while (take_work(w->queue, &value)) {
        if (w->count == WORK_ITEMS) exit(1);
        w->ids[w->count++] = value;
        w->sum += value;
    }
    return NULL;
}
int main(void) {
    WorkQueue q; init_work(&q);
    Work work = {.queue = &q};
    pthread_t producer, consumer;
    CHECK(pthread_create(&consumer, NULL, consume, &work));
    CHECK(pthread_create(&producer, NULL, produce, &work));
    CHECK(pthread_join(producer, NULL));
    CHECK(pthread_join(consumer, NULL));
    bool fifo = work.count == WORK_ITEMS;
    printf("ids=");
    for (size_t i = 0; i < work.count; ++i) {
        printf("%s%d", i ? "," : "", work.ids[i]);
        if (work.ids[i] != (int)i + 1) fifo = false;
    }
    printf("\ncapacity=%d received=%zu fifo=%d sum=%ld\n", WORK_CAP, work.count, fifo, work.sum);
    destroy_work(&q);

    init_work(&q);
    if (!offer_work(&q, 11)) return 1;
    close_work(&q); close_work(&q);
    bool rejected = !offer_work(&q, 22);
    int out = 77;
    bool drained = take_work(&q, &out) && out == 11;
    out = 77;
    bool empty_preserved = !take_work(&q, &out) && out == 77;
    printf("closed_offer_rejected=%d drained=%d empty_preserved=%d\n", rejected, drained, empty_preserved);
    destroy_work(&q);
    return 0;
}
