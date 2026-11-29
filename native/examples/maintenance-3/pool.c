#include "pool.h"
bool live_handle(const Pool *p,Handle h){
    return h.slot<POOL_CAP&&p->nodes[h.slot].live&&p->nodes[h.slot].generation==h.generation;
}
bool allocate(Pool *p,Handle *out){
    for(size_t i=0;i<POOL_CAP;++i)if(!p->nodes[i].live&&p->nodes[i].generation<UINT64_MAX){
        uint64_t next=p->nodes[i].generation+1;
        p->nodes[i]=(Node){.live=true,.generation=next};
        *out=(Handle){i,next};return true;
    }
    return false;
}
bool walk(const Pool *p,Handle root,bool reached[POOL_CAP],size_t *count){
    bool next[POOL_CAP]={false};size_t n=0;Handle h=root;
    for(;;){
        if(!live_handle(p,h)||next[h.slot])return false;
        next[h.slot]=true;++n;
        if(!p->nodes[h.slot].has_child)break;
        h=p->nodes[h.slot].child;
    }
    for(size_t i=0;i<POOL_CAP;++i)reached[i]=next[i];
    *count=n;return true;
}
bool release_node(Pool *p,Handle root,Handle h){
    bool reached[POOL_CAP];size_t count;
    if(!live_handle(p,h)||!walk(p,root,reached,&count)||reached[h.slot]||
        p->nodes[h.slot].snapshot_pin||p->nodes[h.slot].wal_pin)return false;
    p->nodes[h.slot].live=false;p->nodes[h.slot].has_child=false;return true;
}
