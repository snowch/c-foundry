#define _POSIX_C_SOURCE 200809L
#include "admission.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

typedef enum { FIRST, REPLAY, CONFLICT, INVALID } Execution;
typedef struct { bool seen; int delta, reply; } Applied;
typedef struct { Applied records[8]; int state; } Ledger;

Execution apply_once(Ledger *l, int id, int delta, int *reply) {
    if (id<1 || id>8 || delta<1 || delta>8) return INVALID;
    Applied *entry=&l->records[id-1];
    if (entry->seen) {
        if (entry->delta!=delta) return CONFLICT;
        *reply=entry->reply; return REPLAY;
    }
    l->state+=delta;
    *entry=(Applied){true,delta,l->state};
    *reply=entry->reply; return FIRST;
}
int main(void) {
    WorkQueue q; init_work(&q);
    for (int i=1;i<=WORK_CAP;++i)
        if (!offer_work(&q,i)) return 1;
    Admission full=try_admit(&q,99);
    const struct timespec expired={0,0};
    Admission timeout=admit_until(&q,99,&expired);
    close_work(&q);
    Admission closed=try_admit(&q,99);
    bool fifo=true;
    for(int i=1;i<=WORK_CAP;++i) {
        int out=77;
        if (!take_work(&q,&out) || out!=i) fifo=false;
    }
    int out=77;
    bool drained=!take_work(&q,&out) && out==77;
    printf("queue_bound=%d full=%d timed_out=%d closed=%d fifo=%d drained=%d\n",
        WORK_CAP,full==FULL,timeout==TIMED_OUT,closed==CLOSED,fifo,drained);
    destroy_work(&q);

    init_work(&q);
    bool try_ok=try_admit(&q,5)==ADMITTED && take_work(&q,&out) && out==5;
    bool deadline_ok=admit_until(&q,6,&expired)==ADMITTED && take_work(&q,&out) && out==6;
    close_work(&q); destroy_work(&q);
    printf("open_try=%d open_expired=%d\n",try_ok,deadline_ok);

    Ledger l; memset(&l,0,sizeof l); int reply=77;
    bool first=apply_once(&l,1,5,&reply)==FIRST && reply==5;
    bool next=apply_once(&l,2,3,&reply)==FIRST && reply==8;
    bool replay=apply_once(&l,1,5,&reply)==REPLAY && reply==5 && l.state==8;
    reply=77;
    bool conflict=apply_once(&l,1,6,&reply)==CONFLICT && reply==77 && l.state==8;
    bool invalid=apply_once(&l,0,1,&reply)==INVALID && reply==77 && l.state==8;
    printf("first=%d next=%d replay_old_reply=%d conflict_preserved=%d invalid_preserved=%d state=%d\n",
           first,next,replay,conflict,invalid,l.state);
    return 0;
}
