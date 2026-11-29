/* Serialized teaching fixture: distinct owners, not a concurrent queue. */
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>

enum { CAP = 2, REQUESTS = 4 };
typedef struct { unsigned id; int delta; } Request;
typedef struct { Request *slots[CAP]; size_t head,count; bool closed; } OwnedQueue;
typedef struct { unsigned id; bool ok; int after; } Reply;

static Request *make_request(unsigned id,int delta) {
    Request *request=malloc(sizeof *request);
    if(request) *request=(Request){id,delta};
    return request;
}
static bool offer_owned(OwnedQueue *q,Request **caller) {
    if(!*caller || q->closed || q->count==CAP) return false;
    q->slots[(q->head+q->count)%CAP]=*caller;
    ++q->count; *caller=NULL;
    return true;
}
static bool take_owned(OwnedQueue *q,Request **owner) {
    if(*owner || !q->count) return false;
    *owner=q->slots[q->head]; q->slots[q->head]=NULL;
    q->head=(q->head+1)%CAP; --q->count;
    return true;
}
static void close_owned(OwnedQueue *q) { q->closed=true; }
static Reply execute(const Request *request,int *state) {
    bool ok=request->delta>0 && request->delta<=10;
    if(ok) *state+=request->delta;
    return (Reply){request->id,ok,*state};
}
static void release_request(Request **owner,unsigned released[REQUESTS]) {
    if(!*owner) return;
    ++released[(*owner)->id-1];
    free(*owner); *owner=NULL;
}
int main(void) {
    OwnedQueue q={.head=0};
    unsigned released[REQUESTS]={0};
    Request *a=make_request(1,5),*b=make_request(2,0);
    Request *c=make_request(3,7),*d=make_request(4,9),*worker=NULL;
    int state=0,status=1;
    Reply r1={0},r2={0},r3={0};
    if(!a||!b||!c||!d) goto cleanup;
    bool transferred=offer_owned(&q,&a)&&!a&&offer_owned(&q,&b)&&!b;
    bool retained=!offer_owned(&q,&c)&&c&&c->id==3&&c->delta==7;
    if(!transferred||!retained||!take_owned(&q,&worker)) goto cleanup;
    r1=execute(worker,&state); release_request(&worker,released);
    if(!offer_owned(&q,&c)||c) goto cleanup;

    close_owned(&q); close_owned(&q);
    bool closed_retained=!offer_owned(&q,&d)&&d&&d->id==4&&d->delta==9;
    if(!closed_retained) goto cleanup;
    release_request(&d,released);
    if(!take_owned(&q,&worker)) goto cleanup;
    r2=execute(worker,&state); release_request(&worker,released);
    if(!take_owned(&q,&worker)) goto cleanup;
    r3=execute(worker,&state); release_request(&worker,released);
    bool drained=!take_owned(&q,&worker)&&!worker;
    if(!drained||!r1.ok||r2.ok||!r3.ok||
       r1.id!=1||r1.after!=5||r2.id!=2||r2.after!=5||
       r3.id!=3||r3.after!=12) goto cleanup;
    printf("transferred=%d full_retained=%d closed_retained=%d drained=%d\n",
           transferred,retained,closed_retained,drained);
    printf("replies=%u:%s:%d,%u:%s:%d,%u:%s:%d\n",
           r1.id,r1.ok?"ok":"reject",r1.after,r2.id,r2.ok?"ok":"reject",r2.after,
           r3.id,r3.ok?"ok":"reject",r3.after);
    status=0;
cleanup:
    release_request(&worker,released);
    while(take_owned(&q,&worker)) release_request(&worker,released);
    release_request(&a,released); release_request(&b,released);
    release_request(&c,released); release_request(&d,released);
    if(status==0) {
        bool once=true;
        for(size_t i=0;i<REQUESTS;++i) if(released[i]!=1) once=false;
        printf("released=%u,%u,%u,%u exactly_once=%d\n",
               released[0],released[1],released[2],released[3],once);
        if(!once) status=1;
    }
    return status;
}
