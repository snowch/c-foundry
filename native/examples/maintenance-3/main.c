#include "page.h"
#include "pool.h"
#include <stdio.h>
#include <string.h>

int main(void){
    Page page;page_init(&page);size_t a,b;
    if(!page_insert(&page,(const unsigned char*)"Ada",3,&a)||
       !page_insert(&page,(const unsigned char*)"Ken",3,&b))return 1;
    Page bad=page;bad.offset[b]=bad.offset[a];Page before=bad;
    bool overlap=!page_valid(&bad),bad_rejected=!page_compact(&bad);
    printf("valid=%d overlap_rejected=%d compact_bad_rejected=%d unchanged=%d\n",
        page_valid(&page),overlap,bad_rejected,page_same(&bad,&before));
    if(!page_delete(&page,a)||!page_compact(&page))return 1;
    const unsigned char *data;size_t n;
    bool preserved=page_read(&page,b,&data,&n)&&n==3&&memcmp(data,"Ken",3)==0;
    printf("compact_valid=%d remaining_Ken=%d\n",page_valid(&page),preserved);

    Pool pool;memset(&pool,0,sizeof pool);Handle root,old,reused;
    if(!allocate(&pool,&root)||!allocate(&pool,&old))return 1;
    pool.nodes[root.slot].has_child=true;pool.nodes[root.slot].child=old;
    bool reached[POOL_CAP];size_t count;
    if(!walk(&pool,root,reached,&count))return 1;
    bool rooted=!release_node(&pool,root,old);
    pool.nodes[root.slot].has_child=false;
    pool.nodes[old.slot].snapshot_pin=true;
    bool snapshot=!release_node(&pool,root,old);
    pool.nodes[old.slot].snapshot_pin=false;pool.nodes[old.slot].wal_pin=true;
    bool wal=!release_node(&pool,root,old);
    pool.nodes[old.slot].wal_pin=false;
    if(!release_node(&pool,root,old)||!allocate(&pool,&reused))return 1;
    bool stale=!live_handle(&pool,old);
    pool.nodes[root.slot].has_child=true;pool.nodes[root.slot].child=reused;
    if(!walk(&pool,root,reached,&count))return 1;
    printf("root_kept=%d snapshot_kept=%d wal_kept=%d reused=%d stale_rejected=%d reachable=%zu\n",
        rooted,snapshot,wal,reused.slot==old.slot&&reused.generation!=old.generation,stale,count);
    Pool wrong=pool;wrong.nodes[root.slot].child=old;
    bool flags[POOL_CAP]={true,true,true};size_t sentinel=77;
    bool bad_ref=!walk(&wrong,root,flags,&sentinel)&&sentinel==77&&flags[0]&&flags[1]&&flags[2];
    wrong=pool;wrong.nodes[reused.slot].has_child=true;wrong.nodes[reused.slot].child=root;
    bool cycle=!walk(&wrong,root,flags,&sentinel)&&sentinel==77&&flags[0]&&flags[1]&&flags[2];
    Handle third,extra={SIZE_MAX,77};
    if(!allocate(&pool,&third))return 1;
    bool full=!allocate(&pool,&extra)&&extra.slot==SIZE_MAX&&extra.generation==77;
    Pool exhausted;memset(&exhausted,0,sizeof exhausted);
    for(size_t i=0;i<POOL_CAP;++i)exhausted.nodes[i].generation=UINT64_MAX;
    bool saturated=!allocate(&exhausted,&extra)&&extra.slot==SIZE_MAX&&extra.generation==77;
    printf("stale_link_rejected=%d cycle_rejected=%d full_preserved=%d saturated_preserved=%d\n",
        bad_ref,cycle,full,saturated);
    return 0;
}
