#include "journal.h"
#include "journal-test-hooks.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(x) do {if(!(x)){fprintf(stderr,"FAIL line %d: %s\n",__LINE__,#x);exit(EXIT_FAILURE);}}while(0)
static const unsigned char base[]={0x54,0x44,0x42,0x33,1,2,0,0,0,1,90,3,'A','d','a',0,0,0,7,80,3,'L','i','n'};
static const unsigned char logbytes[]={0x54,0x44,0x4c,0x31,1,1,0,3,1,0,1,0,0,0,91,3,'A','d','a',2,1,0,42,0,0,0,70,3,'E','v','e',5,1,0,1,2,0,4,2,0,7,0,0,0,5,2,0};
static const unsigned char compact[]={0x54,0x44,0x42,0x33,1,2,0,0,0,1,91,3,'A','d','a',0,0,0,42,70,3,'E','v','e'};
static const unsigned char suffix[]={0x54,0x44,0x4c,0x31,1,1,0,3,1,0,42,0,0,0,71,3,'E','v','e',5,1,0};
static void write_bytes(const char *path,const unsigned char *b,size_t n){FILE*f=fopen(path,"wb");CHECK(f&&fwrite(b,1,n,f)==n&&fclose(f)==0);}
static void exact_file(const char *path,const unsigned char *b,size_t n){
    unsigned char got[100];FILE*f=fopen(path,"rb");CHECK(f&&n<sizeof got);CHECK(fread(got,1,sizeof got,f)==n);CHECK(!ferror(f)&&fclose(f)==0&&!memcmp(b,got,n));
}
static void row(const DbTable *t,size_t i,int id,const char *name,int score){CHECK(i<t->count&&t->rows[i].id==id&&t->rows[i].score==score&&!strcmp(t->rows[i].name,name));}
static void expected(const DbTable *t,size_t commits,int score){
    CHECK(t->count==(commits==1?3u:2u));row(t,0,1,"Ada",commits?91:90);
    if(commits<2)row(t,1,7,"Lin",80);
    if(commits)row(t,commits==1?2:1,42,"Eve",score);
}
static void replay(const char *path,const unsigned char *bytes,size_t n,DbRecoveryStatus status,size_t commits,size_t off,size_t logical,int score){
    DbTable t;db_init(&t);DbRecoveryResult r={0};
    CHECK(db_recover(&t,path,bytes,n,&r)==status&&r.commits==commits&&r.stop_offset==off);
    expected(&t,logical,score);
}
int main(void){
    CHECK(sizeof base==24&&sizeof logbytes==47&&sizeof suffix==22);
    write_bytes("base.tdb",base,sizeof base);
    DbApp app;db_app_init(&app);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (1, 'Ada', 90);",NULL)==DB_OK);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (7, 'Lin', 80);",NULL)==DB_OK);
    DbVersionedApp owner={0};DbOwnedSnapshot initial={0};
    CHECK(db_versioned_init(&app,&owner)==DB_OK&&db_txn_snapshot(&owner,&initial)==DB_OK);
    DbJournal journal={0};CHECK(db_journal_init(&initial,"base.tdb",DB_RECOVERY_LOG_MAX,UINTMAX_MAX,&journal).code==JOURNAL_OK);
    DbPinHandle pin={0};CHECK(db_journal_pin(&journal,&pin).code==VERSION_OK);
    DbTransaction tx1={.count=2,.ops={{DB_TXN_UPDATE,1,"Ada",91},{DB_TXN_INSERT,42,"Eve",70}}};
    DbTransaction tx2={.count=1,.ops={{DB_TXN_DELETE,7,"ignored",-999}}};
    DbTransaction tx3={.count=1,.ops={{DB_TXN_UPDATE,42,"Eve",71}}};
    uintmax_t g=99;CHECK(db_journal_apply(&journal,&tx1,&g).code==JOURNAL_OK&&g==1&&journal.length==34);
    CHECK(db_journal_apply(&journal,&tx2,&g).code==JOURNAL_OK&&g==2&&journal.length==47);
    CHECK(!memcmp(journal.log,logbytes,sizeof logbytes)&&journal.next_txid==3);
    DbOwnedSnapshot retained={0},fresh={0};
    CHECK(db_journal_read(&journal,pin,&retained).code==VERSION_OK&&retained.generation==0);expected(&retained.app.table,0,70);
    CHECK(db_journal_current(&journal,&fresh).code==VERSION_OK&&fresh.generation==2);expected(&fresh.app.table,2,70);
    replay("base.tdb",logbytes,4,DB_RECOVERY_OK,0,4,0,70);
    replay("base.tdb",logbytes,30,DB_RECOVERY_SHORT_TAIL,0,19,0,70);
    replay("base.tdb",logbytes,34,DB_RECOVERY_OK,1,34,1,70);
    replay("base.tdb",logbytes,44,DB_RECOVERY_OPEN_TAIL,1,44,1,70);
    replay("base.tdb",logbytes,46,DB_RECOVERY_SHORT_TAIL,1,44,1,70);
    replay("base.tdb",logbytes,47,DB_RECOVERY_OK,2,47,2,70);
    puts("journal bytes: literal 47 TDL1 bytes; replay complete/short/open offsets 4,19,34,44,44,47");
    unsigned char saved[sizeof journal],outbytes[sizeof(DbRetiredJournal)];
    DbRetiredJournal retired={0};memset(&retired,0xa5,sizeof retired);memcpy(outbytes,&retired,sizeof retired);
    memcpy(saved,&journal,sizeof journal);g=99;
    DbJournalStatus status=db_journal_apply(&journal,&tx3,&g);
    CHECK(status.code==JOURNAL_VERSION&&status.version_status.code==VERSION_FULL&&g==99&&!memcmp(saved,&journal,sizeof journal));
#define BAD_CHECKPOINT(copy,path,code_value) do{ unsigned char before[sizeof(copy)];memcpy(before,&copy,sizeof copy); \
    CHECK(db_journal_checkpoint(&copy,path,&retired).code==(code_value)); \
    CHECK(!memcmp(before,&copy,sizeof copy)&&!memcmp(outbytes,&retired,sizeof retired)); }while(0)
    DbJournal bad=journal;bad.length=44;BAD_CHECKPOINT(bad,"open.tdb",JOURNAL_REPLAY);
    bad=journal;bad.length=46;BAD_CHECKPOINT(bad,"short.tdb",JOURNAL_REPLAY);
    bad=journal;bad.length=34;BAD_CHECKPOINT(bad,"prefix.tdb",JOURNAL_MISMATCH);
    bad=journal;bad.log[0]=0;BAD_CHECKPOINT(bad,"badlog.tdb",JOURNAL_REPLAY);
    bad=journal;bad.base_generation=1;BAD_CHECKPOINT(bad,"generation.tdb",JOURNAL_MISMATCH);
    bad=journal;bad.versions.current.app.table.rows[0].score=92;BAD_CHECKPOINT(bad,"rows.tdb",JOURNAL_MISMATCH);
    BAD_CHECKPOINT(journal,"base.tdb",JOURNAL_ARGUMENT);
    const unsigned char marker[]={9,7};write_bytes("existing.tdb",marker,sizeof marker);
    BAD_CHECKPOINT(journal,"existing.tdb",JOURNAL_CANDIDATE);exact_file("existing.tdb",marker,sizeof marker);
    BAD_CHECKPOINT(journal,"missing-directory/new.tdb",JOURNAL_CANDIDATE);
    journal_test_fault(J_TEST_SAVE_PARTIAL,"partial.tdb");BAD_CHECKPOINT(journal,"partial.tdb",JOURNAL_SAVE);
    const unsigned char partial[]={'P'};exact_file("partial.tdb",partial,sizeof partial);
    journal_test_fault(J_TEST_LOAD_FAIL,"loadfail.tdb");BAD_CHECKPOINT(journal,"loadfail.tdb",JOURNAL_LOAD);
    exact_file("loadfail.tdb",compact,sizeof compact);
    journal_test_fault(J_TEST_SAVE_WRONG_ROW,"wrong.tdb");BAD_CHECKPOINT(journal,"wrong.tdb",JOURNAL_MISMATCH);
    journal_test_fault(J_TEST_NORMAL,NULL);
    exact_file("base.tdb",base,sizeof base);
    CHECK(db_journal_checkpoint(&journal,"candidate.tdb",&retired).code==JOURNAL_OK);
    exact_file("candidate.tdb",compact,sizeof compact);exact_file("base.tdb",base,sizeof base);
    CHECK(!strcmp(retired.base_path,"base.tdb")&&retired.base_generation==0&&retired.length==47&&!memcmp(retired.log,logbytes,47));
    CHECK(!strcmp(journal.base_path,"candidate.tdb")&&journal.base_generation==2&&journal.length==4&&journal.next_txid==1&&!memcmp(journal.log,logbytes,4));
    CHECK(db_journal_read(&journal,pin,&retained).code==VERSION_OK&&retained.generation==0);expected(&retained.app.table,0,70);
    CHECK(db_journal_release(&journal,pin).code==VERSION_OK);size_t removed=0;
    CHECK(db_journal_reclaim(&journal,&removed).code==VERSION_OK&&removed==2);
    CHECK(db_journal_apply(&journal,&tx3,&g).code==JOURNAL_OK&&g==3&&journal.length==22&&!memcmp(journal.log,suffix,22));
    replay("candidate.tdb",suffix,22,DB_RECOVERY_OK,1,22,2,71);
    puts("checkpoint: actual verified 24-byte candidate; old 47-byte log retained, in-memory reset 4; suffix22 generation3");
    DbJournal limited={0};CHECK(db_journal_init(&initial,"base.tdb",33,UINTMAX_MAX,&limited).code==JOURNAL_OK);
    memcpy(saved,&limited,sizeof limited);g=99;
    CHECK(db_journal_apply(&limited,&tx1,&g).code==JOURNAL_FULL&&g==99&&!memcmp(saved,&limited,sizeof limited));
    DbTransaction invalid={.count=2,.ops={{DB_TXN_UPDATE,1,"Ada",91},{DB_TXN_INSERT,1,"dup",0}}};
    status=db_journal_apply(&limited,&invalid,&g);
    CHECK(status.code==JOURNAL_VERSION&&status.version_status.db_status==DB_DUPLICATE&&!memcmp(saved,&limited,sizeof limited));
    bad=limited;bad.next_txid=65536u;memcpy(saved,&bad,sizeof bad);
    CHECK(db_journal_apply(&bad,&tx1,&g).code==JOURNAL_EXHAUSTED&&!memcmp(saved,&bad,sizeof bad));
    DbOwnedSnapshot wrong=initial;wrong.app.table.rows[0].score=89;
    memcpy(saved,&limited,sizeof limited);
    CHECK(db_journal_init(&wrong,"base.tdb",100,100,&limited).code==JOURNAL_MISMATCH&&!memcmp(saved,&limited,sizeof limited));
    puts("PASS TinyDB checkpoint 15: actual TDL1 encoding, independent recovery, failed checkpoint preservation and verified base selection");
}
