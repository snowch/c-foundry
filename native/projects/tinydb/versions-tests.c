#include "versions.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(x) do {if(!(x)){fprintf(stderr,"FAIL line %d: %s\n",__LINE__,#x);exit(EXIT_FAILURE);}}while(0)
static DbOwnedSnapshot fixture(void){
    DbApp app;db_app_init(&app);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (30, 'Ada', 90);",NULL)==DB_OK);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (10, 'Lin', 80);",NULL)==DB_OK);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (50, 'Eve', 70);",NULL)==DB_OK);
    DbVersionedApp s={0};DbOwnedSnapshot result={0};
    CHECK(db_versioned_init(&app,&s)==DB_OK);CHECK(db_txn_snapshot(&s,&result)==DB_OK);return result;
}
static void verify(DbOwnedSnapshot s,uintmax_t g,unsigned sum,int last){
    CHECK(s.generation==g);
    DbAnalyticsResult a={0};DbSelectResult q={0};
    DbSelectSpec spec={1,100,80,100,DB_SELECT_SCORE_FIRST,DB_PLAN_AUTO,DB_COLUMN_PORTABLE};
    CHECK(db_app_analytics(&s.app,80,100,DB_COLUMN_PORTABLE,&a)==DB_OK);
    CHECK(a.count==2&&a.sum==sum&&a.ids[0]==30&&a.ids[1]==(g?42:10));
    CHECK(db_app_select(&s.app,&spec,&q).phase==SELECT_DONE&&q.rows.count==2);
    CHECK(q.rows.rows[0].id==(g?30:10)&&q.rows.rows[1].id==(g?42:30));
    CHECK(q.rows.rows[1].score==last);
    CHECK(!strcmp(q.rows.rows[0].name,g?"Ada":"Lin")&&!strcmp(q.rows.rows[1].name,g?"Bo":"Ada"));
}
int main(void){
    DbOwnedSnapshot initial=fixture(),a={0},b={0},current={0},old={0};
    DbVersions s={0};CHECK(db_versions_init(&initial,UINTMAX_MAX,&s).code==VERSION_OK);
    DbPinHandle one={0},two={0},third={0};CHECK(db_versions_pin(&s,&one).code==VERSION_OK);
    CHECK(one.generation==0&&one.token==1);CHECK(db_versions_read(&s,one,&old).code==VERSION_OK);
    DbTransaction t1={.count=3,.ops={{DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_DELETE,10,"ignored",-99},{DB_TXN_INSERT,42,"Bo",88}}};
    DbTransaction t2={.count=1,.ops={{DB_TXN_UPDATE,42,"Bo",89}}},t3={.count=1,.ops={{DB_TXN_UPDATE,42,"Bo",90}}};
    uintmax_t g=99;
    CHECK(db_versions_apply(&s,&t1,&g).code==VERSION_OK&&g==1);
    CHECK(db_versions_pin(&s,&two).code==VERSION_OK&&two.generation==1&&two.token==2);
    CHECK(db_versions_pin(&s,&third).code==VERSION_PIN_FULL&&third.token==0);
    CHECK(db_versions_apply(&s,&t2,&g).code==VERSION_OK&&g==2);
    CHECK(s.count==3&&s.entries[0].generation==0&&s.entries[1].generation==1&&s.entries[2].generation==2);
    CHECK(db_versions_read(&s,one,&a).code==VERSION_OK);verify(a,0,170,90);
    CHECK(db_versions_read(&s,two,&b).code==VERSION_OK);verify(b,1,179,88);
    CHECK(db_versions_current(&s,&current).code==VERSION_OK);verify(current,2,180,89);
    unsigned char state[sizeof s];memcpy(state,&s,sizeof state);g=99;
    CHECK(db_versions_apply(&s,&t3,&g).code==VERSION_FULL&&g==99&&memcmp(state,&s,sizeof state)==0);
    size_t removed=99;CHECK(db_versions_reclaim(&s,&removed).code==VERSION_OK&&removed==0);
    CHECK(db_versions_release(&s,one).code==VERSION_OK);
    CHECK(db_versions_reclaim(&s,&removed).code==VERSION_OK&&removed==1&&s.count==2&&s.entries[0].generation==1);
    CHECK(db_versions_apply(&s,&t3,&g).code==VERSION_OK&&g==3&&s.count==3&&s.entries[0].generation==1);
    CHECK(db_versions_read(&s,two,&b).code==VERSION_OK);verify(b,1,179,88);
    CHECK(db_versions_current(&s,&current).code==VERSION_OK);verify(current,3,181,90);
    CHECK(db_versions_pin(&s,&third).code==VERSION_OK&&third.slot==one.slot&&third.token==3);
    unsigned char output[sizeof a];memcpy(output,&a,sizeof output);memcpy(state,&s,sizeof s);
    CHECK(db_versions_read(&s,one,&a).code==VERSION_STALE&&memcmp(output,&a,sizeof a)==0);
    CHECK(db_versions_release(&s,one).code==VERSION_STALE&&memcmp(state,&s,sizeof s)==0);
    CHECK(db_versions_release(&s,two).code==VERSION_OK);
    CHECK(db_versions_release(&s,third).code==VERSION_OK);
    CHECK(db_versions_reclaim(&s,&removed).code==VERSION_OK&&removed==2&&s.count==1&&s.entries[0].generation==3);
    verify(old,0,170,90); /* owned F3 copy survives reclaim */
    puts("versions: pins g0/g1 sums170/179; full g2 sum180; release/reclaim then g3 sum181");
    DbTransaction bad={.count=2,.ops={{DB_TXN_UPDATE,42,"Bo",99},{DB_TXN_INSERT,42,"dup",5}}};
    memcpy(state,&s,sizeof s);g=99;
    DbVersionStatus status=db_versions_apply(&s,&bad,&g);
    CHECK(status.code==VERSION_TXN&&status.db_status==DB_DUPLICATE&&g==99&&memcmp(state,&s,sizeof s)==0);
    DbVersions limited={0};CHECK(db_versions_init(&initial,1,&limited).code==VERSION_OK);
    CHECK(db_versions_pin(&limited,&one).code==VERSION_OK);
    CHECK(db_versions_release(&limited,one).code==VERSION_OK);
    memcpy(state,&limited,sizeof limited);third=(DbPinHandle){0};
    CHECK(db_versions_pin(&limited,&third).code==VERSION_EXHAUSTED&&third.token==0&&memcmp(state,&limited,sizeof limited)==0);
    initial.generation=UINTMAX_MAX;
    CHECK(db_versions_init(&initial,UINTMAX_MAX,&limited).code==VERSION_OK);
    memcpy(state,&limited,sizeof limited);
    CHECK(db_versions_apply(&limited,&t1,&g).code==VERSION_TXN&&memcmp(state,&limited,sizeof limited)==0);
    puts("PASS TinyDB checkpoint 14: retained full generations, two pins, horizon, stale handles and atomic staging");
}
