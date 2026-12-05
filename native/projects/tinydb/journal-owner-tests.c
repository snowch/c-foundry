/* Actual POSIX F3 quiescence -> exclusive F4 handoff. No timing assumption
 * and no concurrent access to the portable journal. */
#include "journal-coordinator.h"
#include "journal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(x) do {if(!(x)){fprintf(stderr,"FAIL line %d: %s\n",__LINE__,#x);exit(EXIT_FAILURE);}}while(0)
static void handoff(void){
    DbApp initial;db_app_init(&initial);
    CHECK(db_app_sql(&initial,"INSERT INTO people VALUES (8, 'Lin', 80);",NULL)==DB_OK);
    DbCoordinator *service=NULL;
    CHECK(db_coordinator_create(&initial,UINTMAX_MAX,&service).code==COORD_OK);
    DbTransaction tx={.count=1,.ops={{DB_TXN_UPDATE,8,"Lin",81}}};
    uintmax_t ticket=0;CHECK(db_coordinator_offer(service,&tx,&ticket).code==COORD_OK);
    CHECK(db_coordinator_start(service).code==COORD_OK);
    CHECK(db_coordinator_close(service).code==COORD_OK);
    CHECK(db_coordinator_join(service).code==COORD_OK);
    DbCoordReply reply={0};CHECK(db_coordinator_collect(service,ticket,false,&reply).code==COORD_OK&&reply.generation==1&&reply.status==DB_OK);
    DbOwnedSnapshot old={0};CHECK(db_coordinator_snapshot(service,&old).code==COORD_OK&&old.generation==1);
    CHECK(db_coordinator_destroy(&service).code==COORD_OK&&service==NULL);
    CHECK(db_save(&old.app.table,"quiesced.tdb")==FILE_OK);
    DbJournal owner={0};CHECK(db_journal_init(&old,"quiesced.tdb",DB_RECOVERY_LOG_MAX,UINTMAX_MAX,&owner).code==JOURNAL_OK);
    DbPinHandle pin={0};CHECK(db_journal_pin(&owner,&pin).code==VERSION_OK&&pin.generation==1);
    tx.ops[0].score=82;uintmax_t g=99;
    CHECK(db_journal_apply(&owner,&tx,&g).code==JOURNAL_OK&&g==2&&owner.length==22&&owner.next_txid==2);
    DbRetiredJournal retired={0};CHECK(db_journal_checkpoint(&owner,"verified.tdb",&retired).code==JOURNAL_OK&&owner.base_generation==2&&retired.base_generation==1);
    CHECK(retired.length==22&&owner.length==4);
    DbOwnedSnapshot pinned={0},latest={0};
    CHECK(db_journal_read(&owner,pin,&pinned).code==VERSION_OK&&pinned.generation==1);
    CHECK(db_journal_current(&owner,&latest).code==VERSION_OK&&latest.generation==2);
    DbRow row={0};CHECK(db_app_sql(&pinned.app,"SELECT * FROM people WHERE id = 8;",&row)==DB_OK&&row.score==81&&!strcmp(row.name,"Lin"));
    CHECK(db_app_sql(&latest.app,"SELECT * FROM people WHERE id = 8;",&row)==DB_OK&&row.score==82);
    CHECK(db_app_sql(&old.app,"SELECT * FROM people WHERE id = 8;",&row)==DB_OK&&row.score==81);
    CHECK(db_journal_release(&owner,pin).code==VERSION_OK);
    puts("PASS actual F3 drain/join/destroy, owned generation1 handoff, journal generation2 and verified base; no second live owner");
}

static DbJournalReply request(DbCoordinator *service,const DbTransaction *txn){
    uintmax_t ticket=0;DbJournalReply reply={0};
    CHECK(db_coordinator_offer(service,txn,&ticket).code==COORD_OK);
    CHECK(db_coordinator_collect_journal(service,ticket,true,&reply).code==COORD_OK&&reply.ticket==ticket);
    return reply;
}
static unsigned sum(DbOwnedSnapshot *s){
    DbAnalyticsResult a={0};CHECK(db_app_analytics(&s->app,80,100,DB_COLUMN_PORTABLE,&a)==DB_OK);return a.sum;
}
static void same_log(const DbRetiredJournal *a,const DbRetiredJournal *b){
    CHECK(!strcmp(a->base_path,b->base_path)&&a->base_generation==b->base_generation&&a->length==b->length);
    CHECK(!memcmp(a->log,b->log,a->length));
}
static void same_owner(void){
    DbApp app;db_app_init(&app);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (30, 'Ada', 90);",NULL)==DB_OK);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (10, 'Lin', 80);",NULL)==DB_OK);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (50, 'Eve', 70);",NULL)==DB_OK);
    DbVersionedApp plain={0};DbOwnedSnapshot initial={0};
    CHECK(db_versioned_init(&app,&plain)==DB_OK&&db_txn_snapshot(&plain,&initial)==DB_OK);
    CHECK(db_save(&initial.app.table,"owner-base.tdb")==FILE_OK);
    DbCoordinator *service=NULL;
    DbJournalOwnerStatus status=db_coordinator_create_journal(&initial,"owner-base.tdb",DB_RECOVERY_LOG_MAX,UINTMAX_MAX,UINTMAX_MAX,&service);
    CHECK(status.coordination.code==COORD_OK&&status.journal.code==JOURNAL_OK&&service);
    DbPinHandle a={0},b={0};CHECK(db_coordinator_journal_pin(service,&a).version.code==VERSION_OK&&a.generation==0);
    CHECK(db_coordinator_start(service).code==COORD_OK);
    DbTransaction tx1={.count=3,.ops={{DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_DELETE,10,"ignored",-99},{DB_TXN_INSERT,42,"Bo",88}}};
    DbTransaction tx2={.count=1,.ops={{DB_TXN_UPDATE,42,"Bo",89}}},tx3={.count=1,.ops={{DB_TXN_UPDATE,42,"Bo",90}}};
    DbJournalReply reply=request(service,&tx1);CHECK(reply.status.code==JOURNAL_OK&&reply.generation==1);
    CHECK(db_coordinator_journal_pin(service,&b).version.code==VERSION_OK&&b.generation==1);
    reply=request(service,&tx2);CHECK(reply.status.code==JOURNAL_OK&&reply.generation==2);
    DbOwnedSnapshot old={0},middle={0},fresh={0};
    CHECK(db_coordinator_journal_read(service,a,&old).version.code==VERSION_OK&&old.generation==0&&sum(&old)==170);
    CHECK(db_coordinator_journal_read(service,b,&middle).version.code==VERSION_OK&&middle.generation==1&&sum(&middle)==179);
    CHECK(db_coordinator_snapshot(service,&fresh).code==COORD_OK&&fresh.generation==2&&sum(&fresh)==180);
    DbRetiredJournal before={0},after={0},retired={0};
    CHECK(db_coordinator_journal_log_copy(service,&before).coordination.code==COORD_OK&&before.length>4);
    reply=request(service,&tx3);CHECK(reply.status.code==JOURNAL_VERSION&&reply.status.version_status.code==VERSION_FULL&&reply.generation==2);
    CHECK(db_coordinator_journal_log_copy(service,&after).coordination.code==COORD_OK);same_log(&before,&after);
    CHECK(db_coordinator_snapshot(service,&fresh).code==COORD_OK&&fresh.generation==2&&sum(&fresh)==180);
    CHECK(db_coordinator_journal_checkpoint(service,"too-early.tdb",&retired).coordination.code==COORD_STATE);
    CHECK(db_coordinator_journal_release(service,a).version.code==VERSION_OK);
    size_t removed=0;CHECK(db_coordinator_journal_reclaim(service,&removed).version.code==VERSION_OK&&removed==1);
    reply=request(service,&tx3);CHECK(reply.status.code==JOURNAL_OK&&reply.generation==3);
    CHECK(db_coordinator_journal_read(service,b,&middle).version.code==VERSION_OK&&sum(&middle)==179);
    CHECK(db_coordinator_snapshot(service,&fresh).code==COORD_OK&&fresh.generation==3&&sum(&fresh)==181);
    CHECK(db_coordinator_close(service).code==COORD_OK&&db_coordinator_join(service).code==COORD_OK);
    CHECK(db_coordinator_journal_log_copy(service,&before).coordination.code==COORD_OK);
    status=db_coordinator_journal_checkpoint(service,"owner-base.tdb",&retired);
    CHECK(status.coordination.code==COORD_OK&&status.journal.code==JOURNAL_ARGUMENT);
    CHECK(db_coordinator_journal_log_copy(service,&after).coordination.code==COORD_OK);same_log(&before,&after);
    status=db_coordinator_journal_checkpoint(service,"owner-new.tdb",&retired);
    CHECK(status.coordination.code==COORD_OK&&status.journal.code==JOURNAL_OK);same_log(&before,&retired);
    CHECK(db_coordinator_journal_log_copy(service,&after).coordination.code==COORD_OK&&after.length==4&&after.base_generation==3);
    CHECK(db_coordinator_journal_read(service,b,&middle).version.code==VERSION_OK&&sum(&middle)==179);
    CHECK(db_coordinator_journal_release(service,b).version.code==VERSION_OK);
    CHECK(db_coordinator_destroy(&service).code==COORD_OK&&service==NULL);
    CHECK(sum(&old)==170);
    status=db_coordinator_create_journal(&initial,"owner-base.tdb",4,UINTMAX_MAX,UINTMAX_MAX,&service);
    CHECK(status.coordination.code==COORD_OK&&status.journal.code==JOURNAL_OK);
    CHECK(db_coordinator_start(service).code==COORD_OK);
    CHECK(db_coordinator_journal_log_copy(service,&before).coordination.code==COORD_OK);
    reply=request(service,&tx1);CHECK(reply.status.code==JOURNAL_FULL&&reply.generation==0);
    CHECK(db_coordinator_snapshot(service,&fresh).code==COORD_OK&&fresh.generation==0&&sum(&fresh)==170);
    CHECK(db_coordinator_journal_log_copy(service,&after).coordination.code==COORD_OK);same_log(&before,&after);
    CHECK(db_coordinator_close(service).code==COORD_OK&&db_coordinator_join(service).code==COORD_OK&&db_coordinator_destroy(&service).code==COORD_OK);
    puts("PASS same F3 worker/lock journal mode: g0/g1 pins, version/log-full preserve publication, reclaim g3, quiesced verified checkpoint");
}
int main(void){handoff();same_owner();return 0;}
