#include "coordinator.h"
#include "coordinator-test-hooks.h"
#include <pthread.h>
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(x) do { if (!(x)) { fprintf(stderr,"FAIL line %d: %s\n",__LINE__,#x); exit(EXIT_FAILURE); } } while (0)
#define OK(call) CHECK((call).code==COORD_OK)
#define POSIX(call) CHECK((call)==0)

static DbApp initial(void) {
    DbApp app;db_app_init(&app);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (30, 'Ada', 90);",NULL)==DB_OK);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (10, 'Lin', 80);",NULL)==DB_OK);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (50, 'Eve', 70);",NULL)==DB_OK);
    return app;
}
static DbTransaction transaction(void) {
    return (DbTransaction){.count=3,.ops={
        {DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_DELETE,10,"",0},{DB_TXN_INSERT,42,"Bo",88}}};
}
static void rows(const DbOwnedSnapshot *copy,uintmax_t gen,int score30,int last_id,int score_last) {
    CHECK(copy->generation==gen && copy->app.table.count==3);
    const DbRow *r=copy->app.table.rows;
    CHECK(r[0].id==30 && !strcmp(r[0].name,"Ada") && r[0].score==score30);
    if(gen==0) {
        CHECK(r[1].id==10 && !strcmp(r[1].name,"Lin") && r[1].score==80);
        CHECK(r[2].id==50 && !strcmp(r[2].name,"Eve") && r[2].score==70);
    } else {
        CHECK(r[1].id==50 && !strcmp(r[1].name,"Eve") && r[1].score==70);
        CHECK(r[2].id==last_id && !strcmp(r[2].name,"Bo") && r[2].score==score_last);
    }
}
static void prior_queries(const DbOwnedSnapshot *copy,int expected_sum,bool fresh) {
    DbAnalyticsResult a={0}; DbSelectResult selection={0};
    DbSelectSpec spec={1,100,80,100,DB_SELECT_ID_FIRST,DB_PLAN_SCAN,DB_COLUMN_AUTO};
    CHECK(db_app_analytics(&copy->app,80,100,DB_COLUMN_AUTO,&a)==DB_OK);
    CHECK(a.count==2 && a.sum==(unsigned)expected_sum && a.ids[0]==30 && a.ids[1]==(fresh?42:10));
    CHECK(db_app_select(&copy->app,&spec,&selection).phase==SELECT_DONE);
    CHECK(selection.rows.count==2 && selection.rows.rows[0].id==(fresh?30:10));
    CHECK(selection.rows.rows[1].id==(fresh?42:30));
    CHECK(!strcmp(selection.rows.rows[0].name,fresh?"Ada":"Lin"));
    CHECK(!strcmp(selection.rows.rows[1].name,fresh?"Bo":"Ada"));
}
typedef struct {
    DbCoordinator *service;
    pthread_mutex_t lock;
    pthread_cond_t changed;
    bool ready,proceed;
    DbOwnedSnapshot old,fresh;
} Reader;
static void *reader(void *arg) {
    Reader *r=arg;
    OK(db_coordinator_snapshot(r->service,&r->old));
    POSIX(pthread_mutex_lock(&r->lock));
    r->ready=true;POSIX(pthread_cond_signal(&r->changed));
    while(!r->proceed) POSIX(pthread_cond_wait(&r->changed,&r->lock));
    POSIX(pthread_mutex_unlock(&r->lock));
    /* Actual old copy is queried after writer drain. New copy is separate;
       no reader holds a pointer into live state while the writer runs. */
    prior_queries(&r->old,170,false);
    OK(db_coordinator_snapshot(r->service,&r->fresh));
    prior_queries(&r->fresh,180,true);
    return NULL;
}
static void verify_balanced(F3Observation o) {
    CHECK(o.allocations==o.frees);
    CHECK(o.mutex_initializations==o.mutex_destroys);
    CHECK(o.cond_initializations==o.cond_destroys);
    CHECK(o.creates==o.joins);
}
static void queue_journey(void) {
    f3_reset(F3_NONE,0);
    DbApp app=initial();DbCoordinator *service=NULL;
    CHECK(db_coordinator_create(&app,UINTMAX_MAX,&service).code==COORD_OK);
    CHECK(service!=NULL);
    Reader r={.service=service};
    POSIX(pthread_mutex_init(&r.lock,NULL));POSIX(pthread_cond_init(&r.changed,NULL));
    pthread_t reading;POSIX(pthread_create(&reading,NULL,reader,&r));
    POSIX(pthread_mutex_lock(&r.lock));
    while(!r.ready) POSIX(pthread_cond_wait(&r.changed,&r.lock));
    POSIX(pthread_mutex_unlock(&r.lock));
    DbTransaction requests[4]={
        transaction(),
        {.count=2,.ops={{DB_TXN_UPDATE,30,"Ada",92},{DB_TXN_INSERT,42,"again",0}}},
        {.count=1,.ops={{DB_TXN_UPDATE,42,"Bo",89}}},
        {.count=1,.ops={{DB_TXN_DELETE,99,"",0}}}
    };
    uintmax_t tickets[4]={0};
    for(size_t i=0;i<4;++i) {
        OK(db_coordinator_offer(service,&requests[i],&tickets[i]));
        CHECK(tickets[i]==i+1);
        memset(&requests[i],0,sizeof requests[i]); /* service owns a copy */
    }
    DbTransaction extra=transaction();
    uintmax_t untouched=123;
    CHECK(db_coordinator_offer(service,&extra,&untouched).code==COORD_FULL && untouched==123);
    DbCoordReply reply={99,77,DB_FULL};
    unsigned char before[sizeof reply];memcpy(before,&reply,sizeof reply);
    CHECK(db_coordinator_collect(service,tickets[0],false,&reply).code==COORD_PENDING);
    CHECK(!memcmp(before,&reply,sizeof reply));
    CHECK(db_coordinator_collect(service,tickets[0],true,&reply).code==COORD_STATE);
    CHECK(!memcmp(before,&reply,sizeof reply));
    CHECK(db_coordinator_close(service).code==COORD_STATE);
    CHECK(db_coordinator_join(service).code==COORD_STATE);
    CHECK(db_coordinator_destroy(&service).code==COORD_STATE && service!=NULL);
    OK(db_coordinator_start(service));
    CHECK(db_coordinator_start(service).code==COORD_STATE);
    OK(db_coordinator_close(service));OK(db_coordinator_close(service));
    CHECK(db_coordinator_offer(service,&extra,&untouched).code==COORD_CLOSED && untouched==123);
    OK(db_coordinator_join(service));
    CHECK(db_coordinator_join(service).code==COORD_STATE);
    CHECK(db_coordinator_destroy(&service).code==COORD_STATE && service!=NULL);

    POSIX(pthread_mutex_lock(&r.lock));r.proceed=true;POSIX(pthread_cond_signal(&r.changed));
    POSIX(pthread_mutex_unlock(&r.lock));POSIX(pthread_join(reading,NULL));
    POSIX(pthread_cond_destroy(&r.changed));POSIX(pthread_mutex_destroy(&r.lock));
    rows(&r.old,0,90,50,70);rows(&r.fresh,2,91,42,89);

    const DbStatus want[]={DB_OK,DB_DUPLICATE,DB_OK,DB_NOT_FOUND};
    const uintmax_t generations[]={1,1,2,2};
    const size_t order[]={2,0,3,1};
    for(size_t j=0;j<4;++j) {
        size_t i=order[j];
        OK(db_coordinator_collect(service,tickets[i],false,&reply));
        CHECK(reply.ticket==tickets[i] && reply.status==want[i] && reply.generation==generations[i]);
        memcpy(before,&reply,sizeof reply);
        CHECK(db_coordinator_collect(service,tickets[i],false,&reply).code==COORD_NOT_FOUND);
        CHECK(!memcmp(before,&reply,sizeof reply));
    }
    F3Observation observed=f3_observation();
    CHECK(observed.txn_calls==4 && observed.creates==1 && observed.joins==1);
    OK(db_coordinator_destroy(&service));CHECK(!service);
    verify_balanced(f3_observation());
    CHECK(app.table.count==3 && app.table.rows[0].score==90 && app.table.rows[1].id==10);
    puts("coordinator FIFO: tickets=1,2,3,4 outcomes=OK,DUPLICATE,OK,NOT_FOUND generations=1,1,2,2");
    puts("coordinator snapshots: old generation=0 sum=170; fresh generation=2 ids=30,50,42 sum=180");
}
typedef struct { DbCoordinator *service;uintmax_t ticket;DbCoordStatus status;DbCoordReply reply; } Collector;
static void *collect_once(void *arg) {
    Collector *c=arg;c->status=db_coordinator_collect(c->service,c->ticket,true,&c->reply);return NULL;
}
static void reuse_journey(void) {
    f3_reset(F3_NONE,0);
    DbApp app=initial();DbCoordinator *c=NULL;OK(db_coordinator_create(&app,2,&c));
    DbTransaction zero={0};uintmax_t ticket=7;
    CHECK(db_coordinator_offer(c,&zero,&ticket).code==COORD_ARGUMENT && ticket==7);
    zero.count=DB_TXN_CAPACITY+1;
    CHECK(db_coordinator_offer(c,&zero,&ticket).code==COORD_ARGUMENT && ticket==7);
    DbTransaction first=transaction();OK(db_coordinator_offer(c,&first,&ticket));CHECK(ticket==1);
    OK(db_coordinator_start(c));
    Collector a={.service=c,.ticket=1,.reply={99,77,DB_FULL}},b=a;
    pthread_t x,y;POSIX(pthread_create(&x,NULL,collect_once,&a));POSIX(pthread_create(&y,NULL,collect_once,&b));
    POSIX(pthread_join(x,NULL));POSIX(pthread_join(y,NULL));
    CHECK((a.status.code==COORD_OK && b.status.code==COORD_NOT_FOUND) ||
          (b.status.code==COORD_OK && a.status.code==COORD_NOT_FOUND));
    Collector *winner=a.status.code==COORD_OK?&a:&b;
    Collector *loser=a.status.code==COORD_OK?&b:&a;
    CHECK(winner->reply.ticket==1 && winner->reply.generation==1 && winner->reply.status==DB_OK);
    CHECK(loser->reply.ticket==99 && loser->reply.generation==77 && loser->reply.status==DB_FULL);
    DbTransaction second={.count=1,.ops={{DB_TXN_UPDATE,42,"Bo",89}}};
    OK(db_coordinator_offer(c,&second,&ticket));CHECK(ticket==2);
    DbCoordReply reply={0};CHECK(db_coordinator_collect(c,1,false,&reply).code==COORD_NOT_FOUND && reply.ticket==0);
    OK(db_coordinator_collect(c,2,true,&reply));CHECK(reply.ticket==2 && reply.generation==2 && reply.status==DB_OK);
    ticket=9;CHECK(db_coordinator_offer(c,&second,&ticket).code==COORD_EXHAUSTED && ticket==9);
    OK(db_coordinator_close(c));OK(db_coordinator_join(c));OK(db_coordinator_destroy(&c));
    verify_balanced(f3_observation());
    puts("coordinator reply ownership: exactly one collector; reuse ticket=2; stale and exhausted rejected");
}
static void completed_capacity(void) {
    f3_reset(F3_NONE,0);
    DbApp app=initial();DbCoordinator *c=NULL;OK(db_coordinator_create(&app,UINTMAX_MAX,&c));
    DbTransaction request={.count=1,.ops={{DB_TXN_UPDATE,30,"Ada",90}}};
    uintmax_t ticket=0;
    for(size_t i=0;i<4;++i){OK(db_coordinator_offer(c,&request,&ticket));CHECK(ticket==i+1);}
    OK(db_coordinator_start(c));
    DbCoordReply reply={0};
    /* Waiting on ticket4 proves prior FIFO work completed without consuming
       tickets1..3; their replies still reserve three slots. */
    OK(db_coordinator_collect(c,4,true,&reply));CHECK(reply.generation==4);
    request.ops[0].kind=(DbTxnKind)99; /* valid envelope; business error */
    OK(db_coordinator_offer(c,&request,&ticket));CHECK(ticket==5);
    ticket=88;CHECK(db_coordinator_offer(c,&request,&ticket).code==COORD_FULL && ticket==88);
    OK(db_coordinator_close(c));OK(db_coordinator_join(c));
    for(uintmax_t i=1;i<4;++i){OK(db_coordinator_collect(c,i,false,&reply));CHECK(reply.status==DB_OK && reply.generation==i);}
    OK(db_coordinator_collect(c,5,false,&reply));CHECK(reply.status==DB_INVALID && reply.generation==4);
    OK(db_coordinator_destroy(&c));verify_balanced(f3_observation());
    puts("coordinator capacity: completed uncollected replies reserve slots; invalid operation receives DB_INVALID");
}
static DbAnalyticsResult row_oracle(const DbTable *table,int lo,int hi) {
    DbAnalyticsResult r={0};r.batch_count=(table->count+3)/4;
    for(size_t i=0;i<table->count;++i) {
        DbRow row=table->rows[i];
        if(row.score<lo || row.score>hi)continue;
        unsigned score=(unsigned)row.score;
        r.masks[i/4]|=1u<<(i%4);
        r.indices[r.count]=i;r.ids[r.count++]=row.id;r.sum+=score;
        if(r.count==1)r.min=r.max=score;
        else {if(score<r.min)r.min=score;if(score>r.max)r.max=score;}
    }
    r.has_rows=r.count!=0;return r;
}
static void same(DbAnalyticsResult a,DbAnalyticsResult b) {
    CHECK(a.count==b.count && a.batch_count==b.batch_count && a.sum==b.sum &&
          a.min==b.min && a.max==b.max && a.has_rows==b.has_rows);
    for(size_t i=0;i<a.count;++i)CHECK(a.indices[i]==b.indices[i] && a.ids[i]==b.ids[i]);
    for(size_t i=0;i<a.batch_count;++i)CHECK(a.masks[i]==b.masks[i]);
}
static void parallel_case(const DbOwnedSnapshot *snapshot,int lo,int hi,DbColumnMode mode,DbParallelAnalytics *out) {
    DbAnalyticsResult sequential={0};
    CHECK(db_app_analytics(&snapshot->app,lo,hi,mode,&sequential)==DB_OK);
    DbAnalyticsResult wanted=row_oracle(&snapshot->app.table,lo,hi);
    same(sequential,wanted);
    unsigned char before[sizeof *snapshot];memcpy(before,snapshot,sizeof before);
    f3_reset(F3_NONE,0);
    OK(db_parallel_analytics(snapshot,lo,hi,mode,out));
    same(out->analytics,wanted);
    CHECK(!memcmp(before,snapshot,sizeof before));
    size_t cut=(snapshot->app.table.count/2/4)*4;
    CHECK(out->generation==snapshot->generation && out->cut==cut && out->used_two_jobs==(cut!=0));
    F3Observation o=f3_observation();
    CHECK(o.analytics_calls==(cut?2u:1u) && o.analytics_rows==snapshot->app.table.count);
    CHECK(o.auto_calls==(mode==DB_COLUMN_AUTO?o.analytics_calls:0) &&
          o.portable_calls==(mode==DB_COLUMN_PORTABLE?o.analytics_calls:0));
    CHECK(o.creates==(cut?2u:0u) && o.joins==o.creates);
    verify_balanced(o);
}
static void parallel_journey(void) {
    DbOwnedSnapshot snapshot={0};db_app_init(&snapshot.app);snapshot.generation=7;
    const int ids[]={30,10,50,20,40,60,70,80,90},scores[]={90,20,90,0,100,80,79,85,80};
    for(size_t i=0;i<9;++i)CHECK(db_insert(&snapshot.app.table,ids[i],"row",scores[i])==DB_OK);
    DbParallelAnalytics out={0};
    parallel_case(&snapshot,80,90,DB_COLUMN_AUTO,&out);
    CHECK(out.cut==4 && out.used_two_jobs && out.analytics.count==5 && out.analytics.sum==425);
    CHECK(out.analytics.masks[0]==5 && out.analytics.masks[1]==10 && out.analytics.masks[2]==1);
    puts("parallel analytics: cut=4 masks=5,10,1 count=5 sum=425 min=80 max=90 generation=7");
    parallel_case(&snapshot,0,0,DB_COLUMN_PORTABLE,&out);
    parallel_case(&snapshot,100,100,DB_COLUMN_PORTABLE,&out);
    parallel_case(&snapshot,1,1,DB_COLUMN_PORTABLE,&out);
    unsigned char saved[sizeof out];memcpy(saved,&out,sizeof saved);
#define BAD(call,code_value) do { CHECK((call).code==(code_value)); CHECK(!memcmp(saved,&out,sizeof out)); } while(0)
    BAD(db_parallel_analytics(&snapshot,-1,90,DB_COLUMN_AUTO,&out),COORD_ARGUMENT);
    BAD(db_parallel_analytics(&snapshot,90,80,DB_COLUMN_AUTO,&out),COORD_ARGUMENT);
    BAD(db_parallel_analytics(&snapshot,80,101,DB_COLUMN_AUTO,&out),COORD_ARGUMENT);
    BAD(db_parallel_analytics(&snapshot,80,90,(DbColumnMode)99,&out),COORD_ARGUMENT);
    BAD(db_parallel_analytics(NULL,80,90,DB_COLUMN_AUTO,&out),COORD_ARGUMENT);
    CHECK(db_parallel_analytics(&snapshot,80,90,DB_COLUMN_AUTO,NULL).code==COORD_ARGUMENT);
    DbOwnedSnapshot invalid=snapshot;invalid.app.table.count=DB_CAPACITY+1;
    BAD(db_parallel_analytics(&invalid,80,90,DB_COLUMN_AUTO,&out),COORD_DB);
    for(unsigned i=0;i<5;++i) {
        F3Fault fault=i==0?F3_ALLOC:i<3?F3_CREATE:F3_ANALYTICS;
        size_t attempt=i==0?1:i<3?i:i-2;
        f3_reset(fault,attempt);
        DbCoordStatus failed=db_parallel_analytics(&snapshot,80,90,DB_COLUMN_AUTO,&out);
        CHECK(failed.code==(i==0?COORD_NO_MEMORY:i<3?COORD_SYSTEM:COORD_DB));
        if(fault==F3_CREATE)CHECK(failed.pthread_error==EAGAIN);
        if(fault==F3_ANALYTICS)CHECK(failed.db_status==DB_INVALID);
        CHECK(!memcmp(saved,&out,sizeof out));
        F3Observation o=f3_observation();verify_balanced(o);
        CHECK(o.creates==(i<2?0u:i==2?1u:2u));
    }
    DbOwnedSnapshot varied={0};db_app_init(&varied.app);varied.generation=22;
    for(size_t n=0;n<=DB_CAPACITY;++n) {
        for(int m=DB_COLUMN_AUTO;m<=DB_COLUMN_PORTABLE;++m) {
            parallel_case(&varied,0,100,(DbColumnMode)m,&out);
            parallel_case(&varied,80,90,(DbColumnMode)m,&out);
            parallel_case(&varied,0,0,(DbColumnMode)m,&out);
        }
        if(n<DB_CAPACITY)CHECK(db_insert(&varied.app.table,(int)(DB_CAPACITY-n),"v",(int)(n*37u%101u))==DB_OK);
    }
    puts("parallel oracle: all counts 0..16, both modes, empty shards and checked create/analytics failures");
}
static void failure_journey(void) {
    DbApp app=initial();
    for(int i=F3_ALLOC;i<=F3_COND_INIT;++i) {
        f3_reset((F3Fault)i,1);
        DbCoordinator *c=NULL;DbCoordStatus status=db_coordinator_create(&app,UINTMAX_MAX,&c);
        CHECK(status.code==(i==F3_ALLOC?COORD_NO_MEMORY:COORD_SYSTEM) && c==NULL);
        if(i!=F3_ALLOC)CHECK(status.pthread_error==EAGAIN);
        F3Observation o=f3_observation();verify_balanced(o);
        CHECK(o.allocations==(i==F3_ALLOC?0u:1u));
        CHECK(o.mutex_initializations==(i==F3_COND_INIT?1u:0u));
    }
    f3_reset(F3_CREATE,1);
    DbCoordinator *c=NULL;OK(db_coordinator_create(&app,UINTMAX_MAX,&c));
    DbTransaction request=transaction();uintmax_t ticket=0;OK(db_coordinator_offer(c,&request,&ticket));
    DbCoordStatus failure=db_coordinator_start(c);
    CHECK(failure.code==COORD_SYSTEM && failure.pthread_error==EAGAIN);
    DbOwnedSnapshot still_old={0};OK(db_coordinator_snapshot(c,&still_old));rows(&still_old,0,90,50,70);
    DbCoordReply reply={0};CHECK(db_coordinator_collect(c,ticket,false,&reply).code==COORD_PENDING);
    OK(db_coordinator_start(c));OK(db_coordinator_close(c));OK(db_coordinator_join(c));
    OK(db_coordinator_collect(c,ticket,false,&reply));CHECK(reply.status==DB_OK && reply.generation==1);
    OK(db_coordinator_destroy(&c));verify_balanced(f3_observation());

    f3_reset(F3_LOCK,1);OK(db_coordinator_create(&app,UINTMAX_MAX,&c));
    ticket=88;failure=db_coordinator_offer(c,&request,&ticket);
    CHECK(failure.code==COORD_SYSTEM && failure.pthread_error==EBUSY && ticket==88);
    OK(db_coordinator_offer(c,&request,&ticket));CHECK(ticket==1);
    OK(db_coordinator_start(c));OK(db_coordinator_close(c));OK(db_coordinator_join(c));OK(db_coordinator_collect(c,ticket,false,&reply));
    OK(db_coordinator_destroy(&c));verify_balanced(f3_observation());
    f3_reset(F3_NONE,0);
    CHECK(db_coordinator_create(&app,0,&c).code==COORD_ARGUMENT && !c);
    CHECK(db_coordinator_create(NULL,1,&c).code==COORD_ARGUMENT && !c);
    CHECK(db_coordinator_create(&app,1,NULL).code==COORD_ARGUMENT);
    DbApp bad=app;bad.table.count=DB_CAPACITY+1;
    CHECK(db_coordinator_create(&bad,1,&c).code==COORD_DB && !c);
    OK(db_coordinator_create(&app,1,&c));OK(db_coordinator_close(c));OK(db_coordinator_destroy(&c));
    verify_balanced(f3_observation());
    puts("coordinator failures: allocation/init/create/lock cleanup and retry verified");
}
int main(void) {
    queue_journey();reuse_journey();completed_capacity();parallel_journey();failure_journey();
    puts("PASS TinyDB checkpoint 13: bounded copied queue, single writer, coherent snapshots and joined analytics");
    return 0;
}
