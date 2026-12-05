#include "versions.h"

static DbVersionStatus vs(DbVersionCode code) { return (DbVersionStatus){code,DB_OK}; }
static DbVersionStatus invalid(void) { return (DbVersionStatus){VERSION_ARGUMENT,DB_INVALID}; }
static bool ready(const DbVersions *s) {
    return s && s->count && s->count<=DB_VERSION_CAPACITY &&
        s->entries[s->count-1].generation==s->current.generation && s->token_limit &&
        s->last_token<=s->token_limit;
}
static size_t reclaim(DbVersions *s) {
    uintmax_t horizon=s->current.generation;
    for(size_t i=0;i<DB_PIN_CAPACITY;++i)
        if(s->pins[i].active && s->pins[i].generation<horizon)
            horizon=s->pins[i].generation;
    size_t removed=0;
    while(removed+1<s->count && s->entries[removed].generation<horizon) ++removed;
    for(size_t i=removed;i<s->count;++i) s->entries[i-removed]=s->entries[i];
    s->count-=removed;
    for(size_t i=s->count;i<DB_VERSION_CAPACITY;++i) s->entries[i]=(DbOwnedSnapshot){0};
    return removed;
}
DbVersionStatus db_versions_init(const DbOwnedSnapshot *initial,uintmax_t limit,DbVersions *out) {
    if(!initial || !limit || !out) return invalid();
    DbVersions candidate={0};
    DbStatus db=db_versioned_init(&initial->app,&candidate.current);
    if(db!=DB_OK) return (DbVersionStatus){VERSION_ARGUMENT,db};
    candidate.current.generation=initial->generation;
    candidate.entries[0]=*initial;candidate.count=1;candidate.token_limit=limit;
    *out=candidate;
    return vs(VERSION_OK);
}
DbVersionStatus db_versions_apply(DbVersions *s,const DbTransaction *request,uintmax_t *generation) {
    if(!ready(s)||!request||!generation) return invalid();
    DbVersions candidate=*s;
    (void)reclaim(&candidate);
    uintmax_t next=0;
    DbStatus db=db_txn_apply(&candidate.current,request,&next);
    if(db!=DB_OK) return (DbVersionStatus){VERSION_TXN,db};
    /* Candidate history is still private on any transaction or capacity failure. */
    if(candidate.count==DB_VERSION_CAPACITY) return vs(VERSION_FULL);
    DbOwnedSnapshot copy={0};
    db=db_txn_snapshot(&candidate.current,&copy);
    if(db!=DB_OK) return (DbVersionStatus){VERSION_TXN,db};
    candidate.entries[candidate.count++]=copy;
    *s=candidate;*generation=next;
    return vs(VERSION_OK);
}
DbVersionStatus db_versions_pin(DbVersions *s,DbPinHandle *out) {
    if(!ready(s)||!out) return invalid();
    size_t slot=0;
    while(slot<DB_PIN_CAPACITY && s->pins[slot].active)++slot;
    if(slot==DB_PIN_CAPACITY)return vs(VERSION_PIN_FULL);
    if(s->last_token==s->token_limit)return vs(VERSION_EXHAUSTED);
    uintmax_t token=s->last_token+1;
    s->pins[slot]=(DbVersionPin){true,token,s->current.generation};
    s->last_token=token;
    *out=(DbPinHandle){slot,token,s->current.generation};
    return vs(VERSION_OK);
}
static bool pinned(const DbVersions *s,DbPinHandle h) {
    return ready(s)&&h.slot<DB_PIN_CAPACITY&&h.token&&s->pins[h.slot].active&&
        s->pins[h.slot].token==h.token&&s->pins[h.slot].generation==h.generation;
}
DbVersionStatus db_versions_read(const DbVersions *s,DbPinHandle h,DbOwnedSnapshot *out) {
    if(!ready(s)||!out)return invalid();
    if(!pinned(s,h))return vs(VERSION_STALE);
    for(size_t i=0;i<s->count;++i)
        if(s->entries[i].generation==h.generation){*out=s->entries[i];return vs(VERSION_OK);}
    return vs(VERSION_STALE);
}
DbVersionStatus db_versions_release(DbVersions *s,DbPinHandle h) {
    if(!ready(s))return invalid();
    if(!pinned(s,h))return vs(VERSION_STALE);
    s->pins[h.slot]=(DbVersionPin){0};
    return vs(VERSION_OK);
}
DbVersionStatus db_versions_reclaim(DbVersions *s,size_t *removed) {
    if(!ready(s)||!removed)return invalid();
    *removed=reclaim(s);
    return vs(VERSION_OK);
}
DbVersionStatus db_versions_current(const DbVersions *s,DbOwnedSnapshot *out) {
    if(!ready(s)||!out)return invalid();
    DbStatus db=db_txn_snapshot(&s->current,out);
    return db==DB_OK?vs(VERSION_OK):(DbVersionStatus){VERSION_TXN,db};
}
