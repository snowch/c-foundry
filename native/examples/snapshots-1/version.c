#include "version.h"

bool visible(const Version *v,uint64_t snapshot) {
    return v->created<=snapshot && (v->deleted==0 || snapshot<v->deleted);
}
bool snapshot_read(const Version *versions,size_t count,uint64_t snapshot,int *out) {
    for(size_t i=count;i>0;--i)
        if(visible(&versions[i-1],snapshot)) {
            *out=versions[i-1].value; return true;
        }
    return false;
}
size_t reclaim(Version *versions,size_t count,uint64_t oldest) {
    size_t kept=0;
    for(size_t i=0;i<count;++i)
        if(versions[i].deleted==0 || versions[i].deleted>oldest)
            versions[kept++]=versions[i];
    return kept;
}
