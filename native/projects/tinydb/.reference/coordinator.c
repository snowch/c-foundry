#include "coordinator.h"
#include <pthread.h>
#include <stdlib.h>
#ifdef DB_COORDINATOR_JOURNAL
#include "journal-coordinator.h"
#include <string.h>
#endif

typedef enum { SLOT_FREE, SLOT_PENDING, SLOT_DONE } SlotState;
typedef struct {
    SlotState state;
    uintmax_t ticket;
    DbTransaction request;
    DbCoordReply reply;
#ifdef DB_COORDINATOR_JOURNAL
    DbJournalReply journal_reply;
#endif
} Slot;
struct DbCoordinator {
    pthread_mutex_t lock;
    pthread_cond_t changed;
    pthread_t worker;
    bool started, closed, joined;
#ifdef DB_COORDINATOR_JOURNAL
    bool journaled;
    union { DbVersionedApp state; DbJournal journal; };
#else
    DbVersionedApp state;
#endif
    uintmax_t last_ticket, ticket_limit;
    size_t head, queued, reserved;
    size_t fifo[DB_COORD_CAPACITY];
    Slot slots[DB_COORD_CAPACITY];
};

static DbCoordStatus cs(DbCoordCode code) {
    return (DbCoordStatus){code,0,DB_OK};
}
static DbCoordStatus syserr(int error) {
    return (DbCoordStatus){COORD_SYSTEM,error,DB_OK};
}
static DbCoordStatus dberr(DbStatus status) {
    return (DbCoordStatus){COORD_DB,0,status};
}
/* Internal failures at validly acquired resources are fatal. Do not
 * continue with uncertain mutex ownership or free possibly live storage. */
static void sync_or_abort(int error) {
    if (error) abort();
}
static void wake(DbCoordinator *c) {
    sync_or_abort(pthread_cond_broadcast(&c->changed));
}
static DbCoordStatus unlock(DbCoordinator *c, DbCoordStatus status) {
    sync_or_abort(pthread_mutex_unlock(&c->lock));
    return status;
}
static void *writer(void *arg) {
    DbCoordinator *c = arg;
    sync_or_abort(pthread_mutex_lock(&c->lock));
    for (;;) {
        while (!c->queued && !c->closed)
            sync_or_abort(pthread_cond_wait(&c->changed,&c->lock));
        if (!c->queued && c->closed) break;
        size_t index = c->fifo[c->head];
        c->head = (c->head+1)%DB_COORD_CAPACITY;
        --c->queued;
        Slot *slot = &c->slots[index];
        if (slot->state != SLOT_PENDING) abort();
#ifdef DB_COORDINATOR_JOURNAL
        if(c->journaled) {
            uintmax_t generation=c->journal.versions.current.generation;
            DbJournalStatus status=db_journal_apply(&c->journal,&slot->request,&generation);
            slot->journal_reply=(DbJournalReply){slot->ticket,generation,status};
        } else
#endif
        {
            uintmax_t generation = c->state.generation;
            DbStatus status = db_txn_apply(&c->state,&slot->request,&generation);
            slot->reply = (DbCoordReply){slot->ticket,generation,status};
        }
        slot->state = SLOT_DONE;
        wake(c);
    }
    sync_or_abort(pthread_mutex_unlock(&c->lock));
    return NULL;
}

DbCoordStatus db_coordinator_create(const DbApp *initial, uintmax_t limit, DbCoordinator **out) {
    if (!initial || !out || !limit) return cs(COORD_ARGUMENT);
    DbVersionedApp state;
    DbStatus db = db_versioned_init(initial,&state);
    if (db != DB_OK) return dberr(db);
    DbCoordinator *c = calloc(1,sizeof *c);
    if (!c) return cs(COORD_NO_MEMORY);
    c->state = state;
    c->ticket_limit = limit;
    int error = pthread_mutex_init(&c->lock,NULL);
    if (error) { free(c); return syserr(error); }
    error = pthread_cond_init(&c->changed,NULL);
    if (error) {
        sync_or_abort(pthread_mutex_destroy(&c->lock));
        free(c); return syserr(error);
    }
    *out = c;
    return cs(COORD_OK);
}
DbCoordStatus db_coordinator_start(DbCoordinator *c) {
    if (!c) return cs(COORD_ARGUMENT);
    int error = pthread_mutex_lock(&c->lock);
    if (error) return syserr(error);
    if (c->started || c->closed) return unlock(c,cs(COORD_STATE));
    error = pthread_create(&c->worker,NULL,writer,c);
    if (error) return unlock(c,syserr(error));
    c->started = true;
    return unlock(c,cs(COORD_OK));
}
DbCoordStatus db_coordinator_offer(DbCoordinator *c, const DbTransaction *request, uintmax_t *ticket) {
    if (!c || !request || !ticket || !request->count || request->count > DB_TXN_CAPACITY)
        return cs(COORD_ARGUMENT);
    int error = pthread_mutex_lock(&c->lock);
    if (error) return syserr(error);
    if (c->closed) return unlock(c,cs(COORD_CLOSED));
    if (c->reserved == DB_COORD_CAPACITY) return unlock(c,cs(COORD_FULL));
    if (c->last_ticket == c->ticket_limit) return unlock(c,cs(COORD_EXHAUSTED));
    size_t index=0;
    while (index < DB_COORD_CAPACITY && c->slots[index].state != SLOT_FREE) ++index;
    if (index==DB_COORD_CAPACITY) abort();
    Slot *slot=&c->slots[index];
    ++c->last_ticket; /* checked against positive bound <= UINTMAX_MAX */
    slot->ticket=c->last_ticket;
    slot->request=*request;
    slot->state=SLOT_PENDING;
    c->fifo[(c->head+c->queued)%DB_COORD_CAPACITY]=index;
    ++c->queued;
    ++c->reserved;
    *ticket=slot->ticket;
    wake(c);
    return unlock(c,cs(COORD_OK));
}
DbCoordStatus db_coordinator_collect(DbCoordinator *c, uintmax_t ticket, bool wait, DbCoordReply *out) {
    if (!c || !ticket || !out) return cs(COORD_ARGUMENT);
    int error = pthread_mutex_lock(&c->lock);
    if (error) return syserr(error);
#ifdef DB_COORDINATOR_JOURNAL
    if(c->journaled)return unlock(c,cs(COORD_STATE));
#endif
    for (;;) {
        Slot *slot=NULL;
        for (size_t i=0;i<DB_COORD_CAPACITY;++i)
            if (c->slots[i].state!=SLOT_FREE && c->slots[i].ticket==ticket) slot=&c->slots[i];
        if (!slot) return unlock(c,cs(COORD_NOT_FOUND));
        if (slot->state==SLOT_DONE) {
            *out=slot->reply;
            slot->state=SLOT_FREE;
            --c->reserved;
            return unlock(c,cs(COORD_OK));
        }
        if (!wait) return unlock(c,cs(COORD_PENDING));
        if (!c->started) return unlock(c,cs(COORD_STATE));
        sync_or_abort(pthread_cond_wait(&c->changed,&c->lock));
    }
}
DbCoordStatus db_coordinator_snapshot(DbCoordinator *c, DbOwnedSnapshot *out) {
    if (!c || !out) return cs(COORD_ARGUMENT);
    int error = pthread_mutex_lock(&c->lock);
    if (error) return syserr(error);
#ifdef DB_COORDINATOR_JOURNAL
    if(c->journaled) {
        DbVersionStatus status=db_journal_current(&c->journal,out);
        return unlock(c,status.code==VERSION_OK?cs(COORD_OK):dberr(status.db_status));
    }
#endif
    DbStatus status = db_txn_snapshot(&c->state,out);
    return unlock(c,status==DB_OK?cs(COORD_OK):dberr(status));
}
DbCoordStatus db_coordinator_close(DbCoordinator *c) {
    if (!c) return cs(COORD_ARGUMENT);
    int error=pthread_mutex_lock(&c->lock);
    if (error) return syserr(error);
    if (!c->started && c->reserved) return unlock(c,cs(COORD_STATE));
    c->closed=true;
    wake(c);
    return unlock(c,cs(COORD_OK));
}
DbCoordStatus db_coordinator_join(DbCoordinator *c) {
    if (!c) return cs(COORD_ARGUMENT);
    int error=pthread_mutex_lock(&c->lock);
    if (error) return syserr(error);
    if (!c->started || !c->closed || c->joined) return unlock(c,cs(COORD_STATE));
    /* The lifecycle controller is unique. Joining while holding the mutex
       would prevent the worker from draining/exiting. */
    sync_or_abort(pthread_mutex_unlock(&c->lock));
    error=pthread_join(c->worker,NULL);
    if (error) return syserr(error); /* still cannot destroy */
    sync_or_abort(pthread_mutex_lock(&c->lock));
    c->joined=true;
    return unlock(c,cs(COORD_OK));
}
DbCoordStatus db_coordinator_destroy(DbCoordinator **handle) {
    if (!handle || !*handle) return cs(COORD_ARGUMENT);
    DbCoordinator *c=*handle;
    int error=pthread_mutex_lock(&c->lock);
    if (error) return syserr(error);
    if (!c->closed || (c->started && !c->joined) || c->reserved)
        return unlock(c,cs(COORD_STATE));
    sync_or_abort(pthread_mutex_unlock(&c->lock));
    sync_or_abort(pthread_cond_destroy(&c->changed));
    sync_or_abort(pthread_mutex_destroy(&c->lock));
    free(c);
    *handle=NULL;
    return cs(COORD_OK);
}

typedef struct {
    DbColumnSnapshot slice;
    int lo,hi;
    DbColumnMode mode;
    DbAnalyticsResult result;
    DbStatus status;
} ReadJob;
typedef struct { ReadJob jobs[2]; pthread_t threads[2]; } ReadRun;

static void *read_slice(void *argument) {
    ReadJob *job=argument;
    job->status=db_column_analytics(&job->slice,job->lo,job->hi,job->mode,&job->result);
    return NULL;
}
static void fill_job(ReadJob *job,const DbColumnSnapshot *snapshot,size_t base,size_t n,
                     int lo,int hi,DbColumnMode mode) {
    job->slice.count=n;
    for(size_t i=0;i<n;++i) {
        job->slice.ids[i]=snapshot->ids[base+i];
        job->slice.scores[i]=snapshot->scores[base+i];
    }
    job->lo=lo;job->hi=hi;job->mode=mode;
}
static void append(DbAnalyticsResult *out,const DbAnalyticsResult *part,size_t base) {
    for(size_t i=0;i<part->batch_count;++i)
        out->masks[base/DB_COLUMN_LANES+i]=part->masks[i];
    out->batch_count+=part->batch_count;
    for(size_t i=0;i<part->count;++i) {
        out->indices[out->count]=base+part->indices[i];
        out->ids[out->count++]=part->ids[i];
    }
    out->sum+=part->sum;
    if(part->has_rows) {
        if(!out->has_rows || part->min<out->min)out->min=part->min;
        if(!out->has_rows || part->max>out->max)out->max=part->max;
        out->has_rows=true;
    }
}
DbCoordStatus db_parallel_analytics(const DbOwnedSnapshot *snapshot,int lo,int hi,
                                    DbColumnMode mode,DbParallelAnalytics *out) {
    if(!snapshot || !out || lo<0 || lo>hi || hi>100 ||
       (mode!=DB_COLUMN_AUTO && mode!=DB_COLUMN_PORTABLE)) return cs(COORD_ARGUMENT);
    DbColumnSnapshot columns={0};
    DbStatus status=db_column_snapshot(&snapshot->app.table,&columns);
    if(status!=DB_OK)return dberr(status);
    DbParallelAnalytics result={0};
    result.generation=snapshot->generation;
    size_t cut=(columns.count/2/DB_COLUMN_LANES)*DB_COLUMN_LANES;
    if(!cut) {
        status=db_column_analytics(&columns,lo,hi,mode,&result.analytics);
        if(status!=DB_OK)return dberr(status);
        *out=result;
        return cs(COORD_OK);
    }
    ReadRun *run=calloc(1,sizeof *run);
    if(!run)return cs(COORD_NO_MEMORY);
    fill_job(&run->jobs[0],&columns,0,cut,lo,hi,mode);
    fill_job(&run->jobs[1],&columns,cut,columns.count-cut,lo,hi,mode);
    int first=pthread_create(&run->threads[0],NULL,read_slice,&run->jobs[0]);
    if(first) { free(run);return syserr(first); }
    int second=pthread_create(&run->threads[1],NULL,read_slice,&run->jobs[1]);
    int joined_first=pthread_join(run->threads[0],NULL);
    int joined_second=second?0:pthread_join(run->threads[1],NULL);
    /* Unknown worker termination cannot justify releasing its context.
       Quarantine this bounded heap object on a genuine join error. */
    if(joined_first || joined_second)return syserr(joined_first?joined_first:joined_second);
    if(second) {free(run);return syserr(second);}
    for(size_t i=0;i<2;++i) if(run->jobs[i].status!=DB_OK) {
        status=run->jobs[i].status;free(run);return dberr(status);
    }
    append(&result.analytics,&run->jobs[0].result,0);
    append(&result.analytics,&run->jobs[1].result,cut);
    result.cut=cut;
    result.used_two_jobs=true;
    free(run);
    *out=result;
    return cs(COORD_OK);
}

#ifdef DB_COORDINATOR_JOURNAL
static DbJournalOwnerStatus owner_status(DbCoordStatus coord) {
    return (DbJournalOwnerStatus){.coordination=coord};
}
static DbJournalOwnerStatus owner_unlock(DbCoordinator *c,DbJournalOwnerStatus status) {
    sync_or_abort(pthread_mutex_unlock(&c->lock));return status;
}
DbJournalOwnerStatus db_coordinator_create_journal(const DbOwnedSnapshot *initial,const char *base,size_t log_limit,uintmax_t token_limit,uintmax_t ticket_limit,DbCoordinator **out) {
    if(!initial||!out||!ticket_limit)return owner_status(cs(COORD_ARGUMENT));
    DbJournal candidate={0};
    DbJournalOwnerStatus status={0};
    status.journal=db_journal_init(initial,base,log_limit,token_limit,&candidate);
    if(status.journal.code!=JOURNAL_OK)return status;
    DbCoordinator *c=NULL;
    status.coordination=db_coordinator_create(&initial->app,ticket_limit,&c);
    if(status.coordination.code!=COORD_OK)return status;
    /* Private service not yet exposed: switch the one live union member. */
    c->journal=candidate;c->journaled=true;*out=c;return status;
}
DbCoordStatus db_coordinator_collect_journal(DbCoordinator *c,uintmax_t ticket,bool wait,DbJournalReply *out) {
    if(!c||!ticket||!out)return cs(COORD_ARGUMENT);
    int error=pthread_mutex_lock(&c->lock);if(error)return syserr(error);
    if(!c->journaled)return unlock(c,cs(COORD_STATE));
    for(;;){
        Slot *slot=NULL;
        for(size_t i=0;i<DB_COORD_CAPACITY;++i)
            if(c->slots[i].state!=SLOT_FREE&&c->slots[i].ticket==ticket)slot=&c->slots[i];
        if(!slot)return unlock(c,cs(COORD_NOT_FOUND));
        if(slot->state==SLOT_DONE){
            *out=slot->journal_reply;
            slot->state = SLOT_FREE;--c->reserved;return unlock(c,cs(COORD_OK));
        }
        if(!wait)return unlock(c,cs(COORD_PENDING));
        if(!c->started)return unlock(c,cs(COORD_STATE));
        sync_or_abort(pthread_cond_wait(&c->changed,&c->lock));
    }
}
/* These entry points all acquire the original F3 mutex, the same lock used by
 * the worker's complete journaled transaction publication. */
#define J_OWNER_BEGIN(c) \
    if(!(c))return owner_status(cs(COORD_ARGUMENT)); \
    int error=pthread_mutex_lock(&(c)->lock);if(error)return owner_status(syserr(error)); \
    if(!(c)->journaled)return owner_unlock(c,owner_status(cs(COORD_STATE))); \
    DbJournalOwnerStatus result={0}
DbJournalOwnerStatus db_coordinator_journal_pin(DbCoordinator *c,DbPinHandle *out){
    J_OWNER_BEGIN(c);result.version=db_journal_pin(&c->journal,out);return owner_unlock(c,result);
}
DbJournalOwnerStatus db_coordinator_journal_read(DbCoordinator *c,DbPinHandle pin,DbOwnedSnapshot *out){
    J_OWNER_BEGIN(c);result.version=db_journal_read(&c->journal,pin,out);return owner_unlock(c,result);
}
DbJournalOwnerStatus db_coordinator_journal_release(DbCoordinator *c,DbPinHandle pin){
    J_OWNER_BEGIN(c);result.version=db_journal_release(&c->journal,pin);return owner_unlock(c,result);
}
DbJournalOwnerStatus db_coordinator_journal_reclaim(DbCoordinator *c,size_t *removed){
    J_OWNER_BEGIN(c);result.version=db_journal_reclaim(&c->journal,removed);return owner_unlock(c,result);
}
DbJournalOwnerStatus db_coordinator_journal_log_copy(DbCoordinator *c,DbRetiredJournal *out){
    if(!out)return owner_status(cs(COORD_ARGUMENT));
    J_OWNER_BEGIN(c);
    DbRetiredJournal copy={0};strcpy(copy.base_path,c->journal.base_path);
    copy.base_generation=c->journal.base_generation;copy.length=c->journal.length;
    memcpy(copy.log,c->journal.log,copy.length);*out=copy;
    return owner_unlock(c,result);
}
DbJournalOwnerStatus db_coordinator_journal_checkpoint(DbCoordinator *c,const char *candidate,DbRetiredJournal *retired){
    J_OWNER_BEGIN(c);
    if(!c->closed||(c->started&&!c->joined)||c->reserved)
        return owner_unlock(c,owner_status(cs(COORD_STATE)));
    result.journal=db_journal_checkpoint(&c->journal,candidate,retired);return owner_unlock(c,result);
}
#undef J_OWNER_BEGIN
#endif
