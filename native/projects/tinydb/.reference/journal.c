#include "journal.h"
#include <limits.h>
#include <stdio.h>
#include <string.h>

static const unsigned char magic[]={0x54,0x44,0x4c,0x31};
static DbJournalStatus js(DbJournalCode code) { return (DbJournalStatus){.code=code}; }
static bool path_ok(const char *p) {
    if(!p||!*p)return false;
    size_t n=0;while(n<=DB_JOURNAL_PATH_MAX&&p[n])++n;
    return n<=DB_JOURNAL_PATH_MAX;
}
static bool ready(const DbJournal *s) {
    return s&&s->length>=sizeof magic&&s->length<=s->log_limit&&s->log_limit<=DB_RECOVERY_LOG_MAX&&
        s->next_txid&&s->next_txid<=65536u&&path_ok(s->base_path);
}
static bool same_rows(const DbTable *a,const DbTable *b) {
    if(a->count!=b->count||a->count>DB_CAPACITY)return false;
    for(size_t i=0;i<a->count;++i)
        if(a->rows[i].id!=b->rows[i].id||a->rows[i].score!=b->rows[i].score||
           strcmp(a->rows[i].name,b->rows[i].name))return false;
    return true;
}
DbJournalStatus db_journal_init(const DbOwnedSnapshot *initial,const char *path,size_t limit,uintmax_t tokens,DbJournal *out) {
    if(!initial||!path_ok(path)||!out||limit<sizeof magic||limit>DB_RECOVERY_LOG_MAX||CHAR_BIT!=8)
        return js(JOURNAL_ARGUMENT);
    DbJournal candidate={0};
    DbVersionStatus version=db_versions_init(initial,tokens,&candidate.versions);
    if(version.code!=VERSION_OK)return (DbJournalStatus){.code=JOURNAL_VERSION,.version_status=version};
    DbTable base;db_init(&base);
    DbFileStatus file=db_load(&base,path);
    if(file!=FILE_OK)return (DbJournalStatus){.code=JOURNAL_LOAD,.file_status=file};
    if(!same_rows(&base,&initial->app.table))return js(JOURNAL_MISMATCH);
    strcpy(candidate.base_path,path);
    candidate.base_generation=initial->generation;
    memcpy(candidate.log,magic,sizeof magic);
    candidate.length=sizeof magic;candidate.log_limit=limit;candidate.next_txid=1;
    *out=candidate;
    return js(JOURNAL_OK);
}
static void header(unsigned char *b,size_t *n,unsigned opcode,uint32_t id) {
    b[(*n)++]=(unsigned char)opcode;
    b[(*n)++]=(unsigned char)id;
    b[(*n)++]=(unsigned char)(id>>8);
}
/* F3 already validated actual transaction semantics; separately enforce
 * representable TDL1 bytes and complete encoded extent. 4*(9+31)+6. */
static bool encode(const DbTransaction *txn,uint32_t id,unsigned char *b,size_t *length) {
    if(!id||id>65535u||!txn->count||txn->count>DB_TXN_CAPACITY)return false;
    size_t n=0;
    header(b,&n,1,id);
    for(size_t i=0;i<txn->count;++i) {
        const DbTxnOp *op=&txn->ops[i];
        if(op->id<=0||(uintmax_t)op->id>UINT32_MAX)return false;
        unsigned code=op->kind==DB_TXN_INSERT?2u:op->kind==DB_TXN_UPDATE?3u:op->kind==DB_TXN_DELETE?4u:0u;
        if(!code)return false;
        header(b,&n,code,id);
        uint32_t key=(uint32_t)op->id;
        for(unsigned k=0;k<4;++k)b[n++]=(unsigned char)(key>>(k*8));
        if(code!=4) {
            const char *end=memchr(op->name,0,sizeof op->name);
            if(!end||end==op->name||op->score<0||op->score>100)return false;
            size_t len=(size_t)(end-op->name);
            b[n++]=(unsigned char)op->score;b[n++]=(unsigned char)len;
            memcpy(b+n,op->name,len);n+=len;
        }
    }
    header(b,&n,5,id);*length=n;
    return true;
}
DbJournalStatus db_journal_apply(DbJournal *s,const DbTransaction *txn,uintmax_t *generation) {
    if(!ready(s)||!txn||!generation||CHAR_BIT!=8)return js(JOURNAL_ARGUMENT);
    DbJournal candidate=*s;
    uintmax_t next=0;
    DbVersionStatus version=db_versions_apply(&candidate.versions,txn,&next);
    if(version.code!=VERSION_OK)return (DbJournalStatus){.code=JOURNAL_VERSION,.version_status=version};
    if(candidate.next_txid>65535u)return js(JOURNAL_EXHAUSTED);
    unsigned char encoded[6+DB_TXN_CAPACITY*(9+DB_NAME_MAX)];
    size_t length=0;
    if(!encode(txn,candidate.next_txid,encoded,&length))return js(JOURNAL_ENCODING);
    if(length>candidate.log_limit-candidate.length)return js(JOURNAL_FULL);
    memcpy(candidate.log+candidate.length,encoded,length);
    candidate.length+=length;
    ++candidate.next_txid;
    *s=candidate;*generation=next;
    return js(JOURNAL_OK);
}
DbVersionStatus db_journal_pin(DbJournal *s,DbPinHandle *o) {return db_versions_pin(s?&s->versions:NULL,o);}
DbVersionStatus db_journal_read(const DbJournal *s,DbPinHandle h,DbOwnedSnapshot *o) {return db_versions_read(s?&s->versions:NULL,h,o);}
DbVersionStatus db_journal_release(DbJournal *s,DbPinHandle h) {return db_versions_release(s?&s->versions:NULL,h);}
DbVersionStatus db_journal_reclaim(DbJournal *s,size_t *r) {return db_versions_reclaim(s?&s->versions:NULL,r);}
DbVersionStatus db_journal_current(const DbJournal *s,DbOwnedSnapshot *o) {return db_versions_current(s?&s->versions:NULL,o);}
DbJournalStatus db_journal_checkpoint(DbJournal *s,const char *path,DbRetiredJournal *retired) {
    if(!ready(s)||!path_ok(path)||!retired||!strcmp(path,s->base_path))return js(JOURNAL_ARGUMENT);
    DbOwnedSnapshot visible={0};
    DbVersionStatus version=db_versions_current(&s->versions,&visible);
    if(version.code!=VERSION_OK)return (DbJournalStatus){.code=JOURNAL_VERSION,.version_status=version};
    DbTable replay,readback;db_init(&replay);db_init(&readback);
    DbRecoveryResult result={0};
    DbRecoveryStatus recover=db_recover(&replay,s->base_path,s->log,s->length,&result);
    if(recover!=DB_RECOVERY_OK||result.stop_offset!=s->length)
        return (DbJournalStatus){.code=JOURNAL_REPLAY,.recovery_status=recover};
    if(s->base_generation>visible.generation||
       visible.generation-s->base_generation!=(uintmax_t)result.commits||
       !same_rows(&visible.app.table,&replay))return js(JOURNAL_MISMATCH);
    /* C17 exclusive creation. Caller must supply unique scratch path and
     * guarantee no alias/competing writer under this sequential contract. */
    FILE *reserve=fopen(path,"wbx");
    if(!reserve)return (DbJournalStatus){.code=JOURNAL_CANDIDATE,.file_status=FILE_IO};
    if(fclose(reserve)!=0)return (DbJournalStatus){.code=JOURNAL_CANDIDATE,.file_status=FILE_IO};
    DbFileStatus file=db_save(&replay,path);
    if(file!=FILE_OK)return (DbJournalStatus){.code=JOURNAL_SAVE,.file_status=file};
    file=db_load(&readback,path);
    if(file!=FILE_OK)return (DbJournalStatus){.code=JOURNAL_LOAD,.file_status=file};
    if(!same_rows(&readback,&replay))return js(JOURNAL_MISMATCH);
    DbRetiredJournal copy={0};strcpy(copy.base_path,s->base_path);
    copy.base_generation=s->base_generation;copy.length=s->length;
    memcpy(copy.log,s->log,s->length);
    /* All fallible work finished. Publish only metadata and the in-memory
     * log reset, keeping retained/pinned versions and immutable old file. */
    strcpy(s->base_path,path);
    s->base_generation=visible.generation;
    memset(s->log,0,sizeof s->log);memcpy(s->log,magic,sizeof magic);
    s->length=sizeof magic;s->next_txid=1;
    *retired=copy;
    return js(JOURNAL_OK);
}
