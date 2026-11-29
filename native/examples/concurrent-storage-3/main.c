#define _POSIX_C_SOURCE 200809L
#include "queue.h"
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

enum { WORK_ITEMS = 8 };
typedef struct { int id; bool ok; long after; } Ack;
typedef struct {
    WorkQueue *queue;
    int reject_id;
    Ack replies[WORK_ITEMS];
    size_t count;
    long state;
} Service;

void *submit(void *arg) {
    Service *s = arg;
    for (int id = 1; id <= WORK_ITEMS; ++id)
        if (!offer_work(s->queue, id)) return NULL;
    close_work(s->queue);
    return NULL;
}
void *writer(void *arg) {
    Service *s = arg;
    int id;
    while (take_work(s->queue, &id)) {
        if (s->count == WORK_ITEMS) exit(1);
        bool ok = id >= 1 && id <= WORK_ITEMS && id != s->reject_id;
        if (ok) s->state += id;
        s->replies[s->count++] = (Ack){id, ok, s->state};
    }
    return NULL;
}
void run_service(int reject_id) {
    WorkQueue q; init_work(&q);
    Service s = {.queue = &q, .reject_id = reject_id};
    pthread_t producer, owner;
    CHECK(pthread_create(&owner, NULL, writer, &s));
    CHECK(pthread_create(&producer, NULL, submit, &s));
    CHECK(pthread_join(producer, NULL));
    CHECK(pthread_join(owner, NULL));

    size_t applied = 0; long expected = 0;
    bool complete = s.count == WORK_ITEMS;
    printf("acks=");
    for (size_t i = 0; i < s.count; ++i) {
        int want_id = (int)i + 1;
        bool want_ok = want_id != reject_id;
        if (want_ok) expected += want_id;
        Ack ack = s.replies[i];
        complete = complete && ack.id == want_id && ack.ok == want_ok && ack.after == expected;
        if (ack.ok) ++applied;
        printf("%s%d:%s:%ld", i ? "," : "", ack.id, ack.ok ? "ok" : "reject", ack.after);
    }
    printf("\nreject_id=%d writer_state=%ld processed=%zu applied=%zu ack_ok=%d\n",
           reject_id, s.state, s.count, applied, complete && s.state == expected);
    destroy_work(&q);
}
int main(void) {
    run_service(0);
    run_service(3);
    return 0;
}
