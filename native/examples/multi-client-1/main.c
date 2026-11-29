#define _POSIX_C_SOURCE 200809L
#include "queue.h"
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

enum { WORK_ITEMS = 8 };
typedef struct { WorkQueue *q; int session; unsigned admitted; } Client;
typedef struct { int session, id; bool seen; } Reply;
typedef struct {
    WorkQueue *q;
    Reply replies[WORK_ITEMS];
    size_t processed;
    long total;
    bool unique, session_order;
} Owner;

void *submit(void *arg) {
    Client *c = arg;
    for (int id = c->session; id <= WORK_ITEMS; id += 2) {
        if (!offer_work(c->q, id)) return NULL;
        ++c->admitted;
    }
    return NULL;
}
void *process(void *arg) {
    Owner *o = arg;
    int next[2] = {1,2}, id;
    while (take_work(o->q, &id)) {
        if (id < 1 || id > WORK_ITEMS || o->replies[id-1].seen) {
            o->unique = false;
            continue;
        }
        int session = (id-1)%2 + 1;
        if (id != next[session-1]) o->session_order = false;
        next[session-1] += 2;
        o->replies[id-1] = (Reply){session,id,true};
        ++o->processed; o->total += id;
    }
    return NULL;
}
int main(void) {
    WorkQueue q; init_work(&q);
    Client clients[] = {{&q,1,0},{&q,2,0}};
    Owner owner = {.q=&q,.unique=true,.session_order=true};
    pthread_t a,b,writer;
    CHECK(pthread_create(&writer,NULL,process,&owner));
    CHECK(pthread_create(&a,NULL,submit,&clients[0]));
    CHECK(pthread_create(&b,NULL,submit,&clients[1]));
    CHECK(pthread_join(a,NULL)); CHECK(pthread_join(b,NULL));
    close_work(&q);
    CHECK(pthread_join(writer,NULL));
    bool matches = owner.processed == WORK_ITEMS &&
        clients[0].admitted == (WORK_ITEMS+1)/2 && clients[1].admitted == WORK_ITEMS/2;
    printf("replies_by_id=");
    for (int i=0;i<WORK_ITEMS;++i) {
        Reply r=owner.replies[i];
        matches = matches && r.seen && r.id==i+1 && r.session==i%2+1;
        printf("%s%d:%d",i?",":"",r.session,r.id);
    }
    printf("\nclients=2 scheduled=%zu unique=%d session_order=%d replies_match=%d owner_total=%ld\n",
           owner.processed,owner.unique,owner.session_order,matches,owner.total);
    destroy_work(&q);
    return 0;
}
