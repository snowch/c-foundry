#include "registry.h"
#include <inttypes.h>
#include <stdio.h>

static bool same_store(const Store *a,const Store *b) {
    if(a->count!=b->count || a->current!=b->current) return false;
    for(size_t i=0;i<a->count;++i) {
        Version x=a->versions[i], y=b->versions[i];
        if(x.value!=y.value || x.created!=y.created || x.deleted!=y.deleted) return false;
    }
    for(size_t i=0;i<READER_CAP;++i) {
        Reader x=a->readers[i],y=b->readers[i];
        if(x.active!=y.active || x.generation!=y.generation || x.snapshot!=y.snapshot) return false;
    }
    return true;
}
static bool check_limits(void) {
    Store full={.versions={{10,1,0}},.count=1,.current=1};
    for(int i=2;i<=VERSION_CAP;++i) if(!publish(&full,i)) return false;
    Store before=full;
    bool capacity=!publish(&full,99)&&same_store(&full,&before);
    Store last={.versions={{10,1,0}},.count=1,.current=UINT64_MAX};
    before=last;
    bool sequence=!publish(&last,99)&&same_store(&last,&before);
    for(size_t i=0;i<READER_CAP;++i) last.readers[i].generation=UINT64_MAX;
    before=last;
    Handle out={SIZE_MAX,77};
    bool generation=!begin_read(&last,&out)&&same_store(&last,&before)&&
        out.slot==SIZE_MAX&&out.generation==77;
    printf("capacity_rejected=%d sequence_saturated=%d generation_saturated=%d\n",
           capacity,sequence,generation);
    return capacity&&sequence&&generation;
}

static bool duplicate_history(void) {
    Store model={.versions={{10,1,0}},.count=1,.current=2};
    Handle one,two,current;
    int a=0,b=0;
    if(!begin_read(&model,&one)||!begin_read(&model,&two)||
       !read_value(&model,one,&a)||!read_value(&model,two,&b)) return false;
    int before_a=a,before_b=b;
    if(!publish(&model,20)||!read_value(&model,one,&a)||!read_value(&model,two,&b)) return false;
    bool after_ok=a==10&&b==10;
    printf("duplicate_before=%d,%d duplicate_after=%d,%d\n",before_a,before_b,a,b);
    if(!end_read(&model,one))return false;
    uint64_t horizon;size_t kept=reclaim_safe(&model,&horizon);
    uint64_t one_horizon=horizon;size_t one_kept=kept;
    if(!end_read(&model,two))return false;
    kept=reclaim_safe(&model,&horizon);
    if(!begin_read(&model,&current)||!read_value(&model,current,&a))return false;
    printf("one_active_horizon=%" PRIu64 " kept=%zu no_active_horizon=%" PRIu64 " kept=%zu newest_sequence=%" PRIu64 " newest=%d\n",
           one_horizon,one_kept,horizon,kept,model.readers[current.slot].snapshot,a);
    return end_read(&model,current)&&before_a==10&&before_b==10&&after_ok&&
           one_horizon==2&&one_kept==2&&horizon==3&&kept==1&&a==20;
}

int main(void) {
    Store store={.versions={{10,1,0}},.count=1,.current=2};
    Handle old,fresh,extra={SIZE_MAX,77};
    if(!begin_read(&store,&old) || !publish(&store,20) ||
       !begin_read(&store,&fresh)) return 1;
    int a=0,b=0;
    if(!read_value(&store,old,&a)||!read_value(&store,fresh,&b)) return 1;
    bool full=!begin_read(&store,&extra);
    printf("old=%d fresh=%d full_rejected=%d preserved=%d\n",
           a,b,full,extra.slot==SIZE_MAX&&extra.generation==77);
    uint64_t horizon; size_t kept=reclaim_safe(&store,&horizon);
    printf("horizon=%" PRIu64 " kept=%zu\n",horizon,kept);
    bool ended=end_read(&store,old);
    int out=77; bool stale=!read_value(&store,old,&out);
    printf("old_ended=%d stale_read_rejected=%d preserved=%d\n",ended,stale,out==77);
    kept=reclaim_safe(&store,&horizon);
    printf("horizon=%" PRIu64 " kept=%zu\n",horizon,kept);
    Handle again;
    if(!begin_read(&store,&again)||!read_value(&store,again,&out)) return 1;
    bool stale_end=!end_read(&store,old);
    printf("reuse=%d stale_end_rejected=%d current=%d\n",
        again.slot==old.slot&&again.generation!=old.generation,stale_end,out);
    if(!end_read(&store,fresh)||!end_read(&store,again)||!check_limits()||!duplicate_history()) return 1;
    return 0;
}
