# Free-page reuse, compaction, and integrity checking

Complete Linux example, ready to edit and run in the browser terminal.

## 63.3 Free-page reuse, compaction, and integrity checking

Free-page reuse and compaction require a reachability and identity policy. An unlinked physical page may still be needed by a snapshot or recovery log.

Also editable and runnable inline in the browser course. This typed, single-owner model runs in the inline C17 toolchain. Use Browser Linux for the separate actual POSIX checkpoint fixture. The model is not a disk or power-failure test.

Separate the page byte invariant from physical-page reuse. page.c validates bounded half-open live ranges before any insert/read/delete/compaction; the copy with equal live offsets rejects without changing bytes or metadata. A valid deletion and compaction keep Ken's copied bytes and original slot ID; borrowed pointers do not survive mutation. pool.c is a separate bounded single-owner model: handles are slot/generation pairs, walk follows at most one child per node, rejects stale references or cycles, and computes root reachability without modifying the caller output on failure. A live page is reusable only when unreachable and both snapshot and WAL pins are clear. Allocate increments the slot generation and rejects exhausted generations instead of wrapping. These Boolean pins are explicit assumed dependencies of this model, not a complete storage allocator or actual reader/log registry. The additional fixtures check an old-generation child link and a reference cycle without modifying walk output; pool full and generation exhaustion preserve the output handle. Native host tools/check_checkpoint_protocol.py also calls the actual page API with independent invalid offset, length, range below free_end, over-capacity count and free_end cases. Each rejects page_read and compaction, preserving all logical page bytes/metadata and the read output sentinel. It also verifies exact-end row, deleted slot rejection and retained Ken bytes after compaction.

### main.c

```c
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
```

### page.h

```c
#ifndef CF_MAINT_PAGE_H
#define CF_MAINT_PAGE_H
#include <stdbool.h>
#include <stddef.h>
enum { PSIZE=64, MAX_SLOTS=8 };
typedef struct { unsigned char bytes[PSIZE]; size_t offset[MAX_SLOTS],length[MAX_SLOTS],count,free_end; } Page;
/* APIs use a live Page and writable outputs; insert data must be a separate readable span.
 * A borrowed page_read pointer is valid only until mutation. */
void page_init(Page *p);
bool page_valid(const Page *p);
bool page_insert(Page *p,const unsigned char *data,size_t n,size_t *slot);
bool page_delete(Page *p,size_t slot);
bool page_compact(Page *p);
bool page_same(const Page *a,const Page *b);
bool page_read(const Page *p,size_t slot,const unsigned char **data,size_t *length);
#endif
```

### page.c

```c
#include "page.h"
#include <string.h>
void page_init(Page *p){memset(p,0,sizeof *p);p->free_end=PSIZE;}
bool page_valid(const Page *p){
    if(p->count>MAX_SLOTS||p->free_end>PSIZE)return false;
    for(size_t i=0;i<p->count;++i)if(p->length[i]){
        if(p->offset[i]<p->free_end||p->offset[i]>PSIZE||p->length[i]>PSIZE-p->offset[i])return false;
        for(size_t j=0;j<i;++j)if(p->length[j]&&
            p->offset[i]<p->offset[j]+p->length[j]&&p->offset[j]<p->offset[i]+p->length[i])return false;
    }
    return true;
}
bool page_insert(Page *p,const unsigned char *data,size_t n,size_t *slot){
    if(!page_valid(p)||!n||p->count==MAX_SLOTS||n>p->free_end)return false;
    size_t i=p->count;
    p->free_end-=n;memcpy(p->bytes+p->free_end,data,n);
    p->offset[i]=p->free_end;p->length[i]=n;++p->count;*slot=i;return true;
}
bool page_delete(Page *p,size_t slot){
    if(!page_valid(p)||slot>=p->count||!p->length[slot])return false;
    p->length[slot]=0;return true;
}
bool page_compact(Page *p){
    if(!page_valid(p))return false;
    Page next;page_init(&next);next.count=p->count;
    for(size_t i=0;i<p->count;++i)if(p->length[i]){
        next.free_end-=p->length[i];next.offset[i]=next.free_end;next.length[i]=p->length[i];
        memcpy(next.bytes+next.free_end,p->bytes+p->offset[i],p->length[i]);
    }
    *p=next;return true;
}
bool page_same(const Page *a,const Page *b){
    if(a->count!=b->count||a->free_end!=b->free_end||memcmp(a->bytes,b->bytes,PSIZE))return false;
    for(size_t i=0;i<MAX_SLOTS;++i)if(a->offset[i]!=b->offset[i]||a->length[i]!=b->length[i])return false;
    return true;
}
bool page_read(const Page *p,size_t slot,const unsigned char **data,size_t *length){
    if(!page_valid(p)||slot>=p->count||!p->length[slot])return false;
    *data=p->bytes+p->offset[slot];*length=p->length[slot];return true;
}
```

### pool.h

```c
#ifndef CF_PAGE_POOL_H
#define CF_PAGE_POOL_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
enum { POOL_CAP=3 };
typedef struct { size_t slot; uint64_t generation; } Handle;
typedef struct { bool live,has_child,snapshot_pin,wal_pin; uint64_t generation; Handle child; } Node;
typedef struct { Node nodes[POOL_CAP]; } Pool;
/* Serialized owner; live writable outputs, no raw page pointer escapes. */
bool allocate(Pool *pool,Handle *out);
bool live_handle(const Pool *pool,Handle h);
bool walk(const Pool *pool,Handle root,bool reached[POOL_CAP],size_t *count);
bool release_node(Pool *pool,Handle root,Handle h);
#endif
```

### pool.c

```c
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
```

Output:

```text
valid=1 overlap_rejected=1 compact_bad_rejected=1 unchanged=1
compact_valid=1 remaining_Ken=1
root_kept=1 snapshot_kept=1 wal_kept=1 reused=1 stale_rejected=1 reachable=2
stale_link_rejected=1 cycle_rejected=1 full_preserved=1 saturated_preserved=1
```

The original page is valid; a copied equal-offset fixture rejects compaction and remains unchanged. Delete Ada and compact, then read fresh Ken bytes. The separate pool first rejects reuse while root reaches old, then after detach while snapshot-pinned and WAL-pinned. Clear pins, release, allocate the same slot with new generation; old handle is rejected. Reattach the new handle and walk exactly two reachable nodes. The last line verifies that a stale reference and a cycle reject preserving walk output, plus full and saturated pool admission preservation.

**Actual separate page reuse guard sequence**

| State of old handle | Release result | Reason |
| --- | --- | --- |
| Root points to old | Reject | Reachable |
| Detached; snapshot pin | Reject | Reader dependency |
| No snapshot; WAL pin | Reject | Log dependency |
| Detached; both pins clear | Release | No modeled dependency |
| Allocate same slot again | Old handle rejects | Generation differs |

**Watch for:** Unlinking a page is not sufficient to reclaim it. Real publication must coordinate roots, snapshots, log retention, mutation and lifetimes. Do not access a borrowed record pointer after page compaction.

**Check:** Is an unlinked page always immediately reusable?

1. No, snapshots or recovery may still reference it
2. Yes

<details><summary>Answer</summary>

No, snapshots or recovery may still reference it. Logical unlinking does not automatically end every reader or recovery dependency.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/maintenance/3). In main.c remove only bad.offset[b]=bad.offset[a];. Run code: overlap_rejected=0 compact_bad_rejected=0 unchanged=1; valid compaction/Ken and all pool flags stay 1, reachable=2; final stale-link/cycle/full/saturation flags stay 1. Explain why the original copied equal ranges reject and why unlinking alone cannot release the pool page.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.
- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.

**Optional further reading (internet required):**

- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)
- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)

Native source: `native/examples/maintenance-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=maintenance-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

