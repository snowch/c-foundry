#include "registry.h"

static bool active_handle(const Store *s,Handle h) {
    return h.slot<READER_CAP && s->readers[h.slot].active &&
           s->readers[h.slot].generation==h.generation;
}
bool begin_read(Store *s,Handle *out) {
    for(size_t i=0;i<READER_CAP;++i)
        if(!s->readers[i].active && s->readers[i].generation<UINT64_MAX) {
            Reader *r=&s->readers[i];
            ++r->generation; r->snapshot=s->current; r->active=true;
            *out=(Handle){i,r->generation}; return true;
        }
    return false;
}
bool end_read(Store *s,Handle h) {
    if(!active_handle(s,h)) return false;
    s->readers[h.slot].active=false; return true;
}
bool read_value(const Store *s,Handle h,int *out) {
    if(!active_handle(s,h)) return false;
    return snapshot_read(s->versions,s->count,s->readers[h.slot].snapshot,out);
}
bool publish(Store *s,int value) {
    if(!s->count || s->count==VERSION_CAP || s->current==UINT64_MAX) return false;
    uint64_t next=s->current+1;
    s->versions[s->count-1].deleted=next;
    s->versions[s->count++]=(Version){value,next,0};
    s->current=next; return true;
}
size_t reclaim_safe(Store *s,uint64_t *horizon) {
    uint64_t oldest=s->current;
    for(size_t i=0;i<READER_CAP;++i)
        if(s->readers[i].active && s->readers[i].snapshot<oldest)
            oldest=s->readers[i].snapshot;
    s->count=reclaim(s->versions,s->count,oldest);
    *horizon=oldest; return s->count;
}
