# Visibility rules and reclaiming old versions

Complete Linux example, ready to edit and run in the browser terminal.

## 68.3 Visibility rules and reclaiming old versions

Old versions can be reclaimed only when no active snapshot may still need them. Version retention is a concurrency and lifetime problem.

Also editable and runnable inline in the browser course. The sequential owner fixture runs with the inline C17 toolchain; Browser Linux also provides the same native source files. It does not execute concurrent publication or reclamation.

The actual Store starts with value10 created at committed sequence1 and current sequence2. begin_read records current in one of two active slots and returns a slot/generation handle, not a pointer. A commit to20 closes the old interval at3 and publishes a new record only when capacity and sequence range permit. A second reader begins at3. Both handles are live; a third admission rejects and preserves its output. reclaim_safe derives the minimum active snapshot (or current if none), then compacts records whose exclusive deletion is at or before that horizon. While snapshot2 is active, retain both records. End the old reader, reject its stale handle, then horizon3 permits retaining just the new record. Reusing a slot increments its generation so the old handle cannot end the new reader. Sequence or generation saturation is rejected, not wrapped. All calls require one serialized owner; a threaded database must protect registry, read and reclamation under the same protocol. check_limits separately fills the version capacity, tests maximum commit sequence and exhausted slot generations; each rejection compares every initialized logical Store field and preserves the handle output. A separate actual duplicate-history function begins two reader handles at current2, reads both old values before publishing3, and reads both old values again afterward. End only one: the remaining snapshot2 still prevents reclamation. End both: no active readers, horizon equals current3 and the old record is compacted away. A newly registered reader starts only at current3; begin_read never accepts an arbitrary historical sequence, so a reclaimed older snapshot cannot be reopened. The fixed version array is not freed during compaction; a pointer's C value may still point into that array while the logical record at the address has changed. Only indices below the new count denote retained records; stale bytes outside count are not retained versions. No pointer into the array escapes the API.

### main.c

```c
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
```

### version.h

```c
#ifndef CF_VERSION_H
#define CF_VERSION_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
typedef struct { int value; uint64_t created, deleted; } Version;
/* One key, committed records sorted by creation, nonoverlapping intervals. */
bool visible(const Version *v,uint64_t snapshot);
bool snapshot_read(const Version *versions,size_t count,uint64_t snapshot,int *out);
size_t reclaim(Version *versions,size_t count,uint64_t oldest);
#endif
```

### version.c

```c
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
```

### registry.h

```c
#ifndef CF_SNAPSHOT_REGISTRY_H
#define CF_SNAPSHOT_REGISTRY_H
#include "version.h"
enum { VERSION_CAP=4, READER_CAP=2 };
typedef struct { bool active; uint64_t generation,snapshot; } Reader;
typedef struct { size_t slot; uint64_t generation; } Handle;
/* Valid Store is owned by one serialized caller. Do not share without
 * synchronized publication, access and reclamation. Handles own no pointers. */
typedef struct {
    Version versions[VERSION_CAP];
    size_t count;
    uint64_t current;
    Reader readers[READER_CAP];
} Store;
bool begin_read(Store *store,Handle *out);
bool end_read(Store *store,Handle handle);
bool read_value(const Store *store,Handle handle,int *out);
bool publish(Store *store,int value);
size_t reclaim_safe(Store *store,uint64_t *horizon);
#endif
```

### registry.c

```c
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
```

Output:

```text
old=10 fresh=20 full_rejected=1 preserved=1
horizon=2 kept=2
old_ended=1 stale_read_rejected=1 preserved=1
horizon=3 kept=1
reuse=1 stale_end_rejected=1 current=20
capacity_rejected=1 sequence_saturated=1 generation_saturated=1
duplicate_before=10,10 duplicate_after=10,10
one_active_horizon=2 kept=2 no_active_horizon=3 kept=1 newest_sequence=3 newest=20
```

The old and fresh reader values are 10 and 20. The full registry rejects the third handle. Horizon2 keeps both; after end_read(old), stale read rejects with 77 intact, horizon3 keeps only the open version. A new reader reuses the slot with a different generation, so old end rejects. The current reader sees 20. The last line confirms capacity, sequence and generation limits are rejected without mutation. In the separate duplicate history both reads are10 before and after publication. One remaining old reader keeps both; ending both gives no-active horizon3 and one record. A new reader sees only current20.

**Separate actual duplicate-history fixture**

| Stage | Active snapshot sequences | Observed / retained |
| --- | --- | --- |
| Before publication | 2,2 | 10,10 |
| Publish new at3 | 2,2 | 10,10 |
| End one | 2 | horizon2, keeps2 |
| End both | none | horizon3, keeps1 |
| Begin new reader | 3 | 20; historical admission unsupported |

### Active reader slots determine reclamation

When can the old version be removed?

The actual old snapshot2 and fresh3 remain active; minimum2 keeps both. End old and reject stale handle; minimum3 removes closed old record. Reuse the old slot with a new generation, so stale end rejects.

This is the original serialized registry fixture, not a concurrent execution trace. A handle stores slot and generation, never a raw pointer to a compactable record.

**Watch for:** Never accept an arbitrary reclamation horizon supplied by a caller or let raw record pointers escape compaction. An abandoned active reader prevents safe reclamation; cancellation, concurrent read lifetimes, publication and multi-key snapshots require further design. This sequential owner model does not promise concurrent or durable MVCC.

**Check:** May a version deleted at timestamp 3 be freed while a reader at snapshot timestamp 2 is still active?

1. No
2. Yes

<details><summary>Answer</summary>

No. That reader still requires the value visible before deletion time three.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/snapshots/3). In main.c change publish(&store,20) to publish(&store,25). Run code: old=10 fresh=25, horizon2 keeps2, horizon3 keeps1 and current=25; all rejection flags remain 1. Explain why end_read(old), not the caller's guess about time, releases the old record. The separate duplicate-history fixture still prints duplicate_before=10,10 duplicate_after=10,10 and one_active_horizon=2 kept=2 no_active_horizon=3 kept=1 newest_sequence=3 newest=20 because it uses its own unchanged value20. Explain why two readers at the same boundary count separately.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.
- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)
- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)

Native source: `native/examples/snapshots-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=snapshots-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

