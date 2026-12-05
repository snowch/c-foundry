#include "transaction.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(x) do { if (!(x)) { fprintf(stderr,"FAIL line %d: %s\n",__LINE__,#x); exit(EXIT_FAILURE); } } while (0)

static DbApp fixture(void) {
    DbApp app; db_app_init(&app);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (30, 'Ada', 90);",NULL)==DB_OK);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (10, 'Lin', 80);",NULL)==DB_OK);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (50, 'Eve', 70);",NULL)==DB_OK);
    return app;
}
static void row(const DbTable *table,size_t i,int id,const char *name,int score) {
    CHECK(i<table->count);
    CHECK(table->rows[i].id==id && !strcmp(table->rows[i].name,name) && table->rows[i].score==score);
}
static void old_rows(const DbApp *app) {
    CHECK(app->table.count==3);
    row(&app->table,0,30,"Ada",90);row(&app->table,1,10,"Lin",80);row(&app->table,2,50,"Eve",70);
}
static void new_rows(const DbApp *app) {
    CHECK(app->table.count==3);
    row(&app->table,0,30,"Ada",91);row(&app->table,1,50,"Eve",70);row(&app->table,2,42,"Bo",88);
}
static void stored_queries(const DbOwnedSnapshot *snapshot,bool fresh) {
    DbAnalyticsResult a={0}; DbSelectResult r={0};
    DbSelectSpec spec={1,100,80,100,DB_SELECT_SCORE_FIRST,DB_PLAN_AUTO,DB_COLUMN_PORTABLE};
    CHECK(db_app_analytics(&snapshot->app,80,100,DB_COLUMN_PORTABLE,&a)==DB_OK);
    CHECK(a.count==2 && a.sum==(fresh?179u:170u));
    CHECK(a.ids[0]==30 && a.ids[1]==(fresh?42:10));
    CHECK(db_app_select(&snapshot->app,&spec,&r).phase==SELECT_DONE);
    CHECK(r.rows.count==2);
    CHECK(r.rows.rows[0].id==(fresh?30:10) && r.rows.rows[0].score==(fresh?91:80));
    CHECK(r.rows.rows[1].id==(fresh?42:30) && r.rows.rows[1].score==(fresh?88:90));
    CHECK(!strcmp(r.rows.rows[0].name,fresh?"Ada":"Lin"));
    CHECK(!strcmp(r.rows.rows[1].name,fresh?"Bo":"Ada"));
}
int main(void) {
    DbApp initial=fixture();
    DbVersionedApp state={0};
    CHECK(db_versioned_init(&initial,&state)==DB_OK);
    CHECK(state.generation==0);old_rows(&state.app);
    DbOwnedSnapshot retained={0},fresh={0};
    CHECK(db_txn_snapshot(&state,&retained)==DB_OK);
    CHECK(retained.generation==0);old_rows(&retained.app);
    unsigned char initial_bytes[sizeof initial],retained_bytes[sizeof retained];
    memcpy(initial_bytes,&initial,sizeof initial);
    memcpy(retained_bytes,&retained,sizeof retained);
    DbTransaction request={.count=3,.ops={
        {DB_TXN_UPDATE,30,"Ada",91},
        {DB_TXN_DELETE,10,"ignored",-99},
        {DB_TXN_INSERT,42,"Bo",88}
    }};
    unsigned char request_bytes[sizeof request];
    memcpy(request_bytes,&request,sizeof request);
    uintmax_t generation=77;
    CHECK(db_txn_apply(&state,&request,&generation)==DB_OK);
    CHECK(generation==1 && state.generation==1);new_rows(&state.app);
    CHECK(db_txn_snapshot(&state,&fresh)==DB_OK && fresh.generation==1);
    old_rows(&retained.app);new_rows(&fresh.app);
    CHECK(!memcmp(initial_bytes,&initial,sizeof initial));
    CHECK(!memcmp(retained_bytes,&retained,sizeof retained));
    CHECK(!memcmp(request_bytes,&request,sizeof request));
    stored_queries(&retained,false);stored_queries(&fresh,true);
    puts("transaction snapshots: generation0 ids=30,10,50 sum=170; generation1 ids=30,50,42 sum=179");

    /* Failing later op must preserve the first live row, every other row,
       generation and the exact prior success output object. */
    unsigned char before[sizeof state];memcpy(before,&state,sizeof state);
#define BAD(req,expected) do { generation=77; CHECK(db_txn_apply(&state,&(req),&generation)==(expected)); \
    CHECK(generation==77 && !memcmp(before,&state,sizeof state)); } while(0)
    DbTransaction duplicate={.count=2,.ops={{DB_TXN_UPDATE,30,"Ada",92},{DB_TXN_INSERT,42,"again",0}}};
    BAD(duplicate,DB_DUPLICATE);
    DbTransaction missing={.count=2,.ops={{DB_TXN_UPDATE,30,"Ada",92},{DB_TXN_DELETE,99,"",0}}};
    BAD(missing,DB_NOT_FOUND);
    DbTransaction bad=duplicate;bad.ops[1].kind=(DbTxnKind)99;BAD(bad,DB_INVALID);
    bad=duplicate;bad.ops[1].id=81;bad.ops[1].score=101;BAD(bad,DB_INVALID);
    bad=duplicate;bad.ops[1].id=0;BAD(bad,DB_INVALID);
    bad=duplicate;bad.ops[1].id=81;memset(bad.ops[1].name,'a',sizeof bad.ops[1].name);BAD(bad,DB_INVALID);
    bad=duplicate;bad.ops[1].id=81;bad.ops[1].name[0]=0;BAD(bad,DB_INVALID);
    bad=duplicate;bad.count=0;BAD(bad,DB_INVALID);
    bad.count=DB_TXN_CAPACITY+1;BAD(bad,DB_INVALID);
    CHECK(db_txn_apply(NULL,&request,&generation)==DB_INVALID);
    CHECK(db_txn_apply(&state,NULL,&generation)==DB_INVALID);
    CHECK(db_txn_apply(&state,&request,NULL)==DB_INVALID);
    CHECK(generation==77 && !memcmp(before,&state,sizeof state));
    state.generation=UINTMAX_MAX;memcpy(before,&state,sizeof state);BAD(request,DB_INVALID);
    state.generation=1;
    puts("transaction rejection: late duplicate/missing/invalid, empty/oversize and saturated generation preserve state");

    /* Independent full-capacity transfer: update a row then try inserting;
       later failure rolls back even a valid preceding mutation. Delete-first
       and insert-then-delete are not equivalent at capacity. */
    DbApp full;db_app_init(&full);
    for(int id=1;id<=DB_CAPACITY;++id) CHECK(db_insert(&full.table,id,"same",0)==DB_OK);
    CHECK(db_versioned_init(&full,&state)==DB_OK);
    memcpy(before,&state,sizeof state);
    DbTransaction over={.count=2,.ops={{DB_TXN_UPDATE,1,"changed",2},{DB_TXN_INSERT,99,"new",1}}};
    BAD(over,DB_FULL);
    DbTransaction swap={.count=2,.ops={{DB_TXN_DELETE,1,"",0},{DB_TXN_INSERT,99,"new",1}}};
    CHECK(db_txn_apply(&state,&swap,&generation)==DB_OK && generation==1);
    CHECK(state.app.table.count==DB_CAPACITY && state.app.table.rows[0].id==2);
    row(&state.app.table,DB_CAPACITY-1,99,"new",1);
    /* App/snapshot validation and exact output bytes. */
    memcpy(before,&state,sizeof state);
    DbApp invalid=initial;invalid.table.count=DB_CAPACITY+1;
    CHECK(db_versioned_init(&invalid,&state)==DB_INVALID && !memcmp(before,&state,sizeof state));
    CHECK(db_versioned_init(NULL,&state)==DB_INVALID && !memcmp(before,&state,sizeof state));
    CHECK(db_versioned_init(&initial,NULL)==DB_INVALID);
    DbVersionedApp broken=state;broken.app.table.rows[0].score=-1;
    unsigned char old_copy[sizeof fresh];memcpy(old_copy,&fresh,sizeof fresh);
    CHECK(db_txn_snapshot(&broken,&fresh)==DB_INVALID && !memcmp(old_copy,&fresh,sizeof fresh));
    CHECK(db_txn_snapshot(NULL,&fresh)==DB_INVALID && !memcmp(old_copy,&fresh,sizeof fresh));
    CHECK(db_txn_snapshot(&state,NULL)==DB_INVALID);
    puts("PASS TinyDB checkpoint 12: staged typed transaction, generation, copied snapshots and prior queries");
    return 0;
}
