# Chapter 53: Recovery and maintenance

Part 11: Advanced TinyDB. Teaching baseline: C17.

Maintain ordered recovery and safe storage reuse. Replay a typed log suffix from a known committed checkpoint, verify an actual isolated POSIX checkpoint publication before retiring the old log, and separate page integrity from generation-tagged reachability and reader/log pins. These bounded fixtures are not a complete crash-recovery or concurrent allocator implementation.

## Outcomes

- Replay only complete committed work after an applied log position.
- Order checkpoint publication before log truncation.
- Check page integrity before compaction and reuse.

## 53.1 Extending the write-ahead log

A log sequence number (LSN) identifies a position in a stable ordered log. Recovery must know which committed position a checkpoint already includes.

Also editable and runnable inline in the browser course. This typed, single-owner model runs in the inline C17 toolchain. Use Browser Linux for the separate actual POSIX checkpoint fixture. The model is not a disk or power-failure test.

The trusted checkpoint publishes value10 at committed log position3. This model uses typed in-memory records and a caller-supplied valid checkpoint, not encoded bytes. Skip only the retained leading prefix at or below that initial applied LSN. Once suffix replay begins, every record must have the next LSN and matching transaction rules. BEGIN creates one pending value; SET changes pending; only matching COMMIT publishes value and applied LSN together. An open tail or invalid suffix keeps the last complete commit; distinguish status and accepted suffix count. A duplicate after publication is invalid rather than silently skipped as an old prefix. UINT64_MAX prevents increment wrap. Native host CI additionally tests zero transaction ID, a nested BEGIN, a mismatched transaction, a supplied checkpoint inside a retained transaction, the last representable commit and a wrapped suffix. That test can reject a visible unmatched COMMIT but cannot authenticate the trusted checkpoint or skipped prefix.

### main.c

```c
#include <inttypes.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

enum { BEGIN_REC=1, SET_REC, COMMIT_REC };
typedef struct { uint64_t lsn; unsigned kind,tx; uint32_t value; } LogRecord;
typedef struct { uint64_t applied; uint32_t value; } Checkpoint;
typedef enum { COMPLETE, OPEN_TX, INVALID_SUFFIX } ReplayStatus;
typedef struct { Checkpoint state; ReplayStatus status; size_t skipped,processed; } Replay;

Replay replay(const LogRecord *log,size_t n,Checkpoint base) {
    Replay result={.state=base,.status=COMPLETE};
    unsigned active=0; uint64_t seen=base.applied; uint32_t pending=base.value;
    bool suffix=false;
    for(size_t i=0;i<n;++i) {
        LogRecord r=log[i];
        if(!suffix && r.lsn<=base.applied) { ++result.skipped; continue; }
        suffix=true;
        if(seen==UINT64_MAX || r.lsn!=seen+1 || !r.tx) {
            result.status=INVALID_SUFFIX; return result;
        }
        if(r.kind==BEGIN_REC && !active) { active=r.tx; pending=result.state.value; }
        else if(r.kind==SET_REC && active==r.tx) pending=r.value;
        else if(r.kind==COMMIT_REC && active==r.tx) {
            result.state=(Checkpoint){r.lsn,pending}; active=0;
        } else { result.status=INVALID_SUFFIX; return result; }
        seen=r.lsn; ++result.processed;
    }
    if(active) result.status=OPEN_TX;
    return result;
}
static void show(const char *label,Replay r) {
    const char *status=r.status==COMPLETE?"complete":r.status==OPEN_TX?"open":"invalid";
    printf("%s value=%" PRIu32 " applied=%" PRIu64 " status=%s skipped=%zu processed=%zu\n",
          label,r.state.value,r.state.applied,status,r.skipped,r.processed);
}
int main(void) {
    LogRecord log[]={{1,BEGIN_REC,1,0},{2,SET_REC,1,10},{3,COMMIT_REC,1,0},
                     {4,BEGIN_REC,2,0},{5,SET_REC,2,20},{6,COMMIT_REC,2,0},{6,COMMIT_REC,2,0}};
    Checkpoint base={3,10};
    Replay complete=replay(log,6,base);
    show("complete",complete);
    show("repeat",replay(log,6,complete.state));
    show("open",replay(log,5,base));
    log[5].lsn=7; show("gap",replay(log,6,base)); log[5].lsn=6;
    show("duplicate",replay(log,7,base));
    return 0;
}
```

Output:

```text
complete value=20 applied=6 status=complete skipped=3 processed=3
repeat value=20 applied=6 status=complete skipped=6 processed=0
open value=10 applied=3 status=open skipped=3 processed=2
gap value=10 applied=3 status=invalid skipped=3 processed=2
duplicate value=20 applied=6 status=invalid skipped=3 processed=3
```

Complete suffix 4–6 publishes20@6; replaying the same retained log from that checkpoint skips all six. Stopping before COMMIT leaves 10@3/open. A gap at 7 leaves 10@3/invalid. A duplicate after the complete commit returns 20@6/invalid. Status and processed count distinguish the actual paths.

### Only matching commit advances the checkpoint

What happens to the last committed value after each suffix outcome?

The actual complete and repeat cases retain20@6. Open and gap leave10@3. A duplicate after successful commit is invalid but retains20@6.

The records are not an on-disk encoding. Prefix already included by the trusted checkpoint may be skipped, but a started suffix must be contiguous.

**Watch for:** This is a typed single-value sequential replay model. An actual disk format needs framing, explicit byte encoding, integrity and durable publication rules. Do not derive applied LSN from a tentative SET or silently skip a gap.

**Check:** What changes the applied checkpoint position in this model?

1. A complete matching COMMIT
2. Every record, even an uncommitted SET

<details><summary>Answer</summary>

A complete matching COMMIT. Only completed committed state is published; the processed suffix count separately describes accepted tentative records.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/maintenance/1). In main.c change {5,SET_REC,2,20} to {5,SET_REC,2,25}. Run code. Complete, repeat and duplicate retain value25@6 with their original statuses; open and gap retain value10@3. Explain why changing a SET does not publish an incomplete transaction.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.
- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.

**Optional further reading (internet required):**

- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)
- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)

Native source: `native/examples/maintenance-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=maintenance-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 53.2 Checkpoints and log truncation

A checkpoint permits old log removal only after the snapshot is safely published. Reversing that order can erase the only recoverable copy.

The Linux/POSIX fixture has one owner in a fresh scratch directory, no actual concurrent writers to pause. It requires absent destination files; exclusive creation avoids overwriting an existing WAL/temp, and the checkpoint-existence check assumes no competing paths. Encode SNP1 magic, eight little-endian LSN bytes and four value bytes. Write/flush/sync the old log, write/flush/sync/close the temporary snapshot, rename it, then sync and close the containing directory. Only after those operations succeed may this fixture truncate and sync its old log. Check actual byte count with fstat and reopen the exact checkpoint bytes, check EOF, decode the real value and LSN for output. The optional retain_log edit keeps the old log after publication as a controlled protocol boundary, not a crash or power-loss test. The literal seven-byte old-log is only a marker, not encoded transaction records or an actual recovery source. The native test injects error returns at write, flush, sync, rename and truncate boundaries; subsequent real fclose may still flush buffered bytes. It independently checks current exact file bytes, not durability or actual process interruption.

### Checkpoint before retiring recovery information

Log retirement depends on persisted state and the readers that still need it.

The actual isolated POSIX fixture writes, flushes and syncs old WAL; writes, flushes, syncs and closes checkpoint.tmp; renames it to checkpoint.db and syncs the directory; then truncates and syncs wal.log. It reads actual snapshot bytes and WAL size. A separate retain-log edit stops retirement after publication; no power-failure guarantee.

One isolated owner, no competing path writers. Calls and actual file readback are verified; no power-loss crash test or complete filesystem protocol is claimed.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <fcntl.h>
#include <inttypes.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

static void put_le(unsigned char *out,uint64_t value,size_t width) {
    for(size_t i=0;i<width;++i) out[i]=(unsigned char)(value>>(8*i));
}
static uint64_t get_le(const unsigned char *in,size_t width) {
    uint64_t value=0;
    for(size_t i=0;i<width;++i) value|=(uint64_t)in[i]<<(8*i);
    return value;
}
int main(void) {
    uint64_t lsn=3; uint32_t value=10;
    bool retain_log=false;
    unsigned char snapshot[16]={0x53,0x4e,0x50,0x31};
    put_le(snapshot+4,lsn,8); put_le(snapshot+12,value,4);
    /* Only run in a fresh isolated fixture directory; no competing writers. */
    FILE *existing=fopen("checkpoint.db","rb");
    if(existing){fclose(existing);return 1;}
    if(errno!=ENOENT) return 1;
    FILE *log=fopen("wal.log","w+bx");
    if(!log) return 1;
    if(fwrite("old-log",1,7,log)!=7 || fflush(log) || fsync(fileno(log))) {
        fclose(log);return 1;
    }
    FILE *temp=fopen("checkpoint.tmp","wbx");
    if(!temp){fclose(log);return 1;}
    bool ok=fwrite(snapshot,1,sizeof snapshot,temp)==sizeof snapshot &&
            fflush(temp)==0 && fsync(fileno(temp))==0;
    int closed=fclose(temp);
    if(!ok || closed || rename("checkpoint.tmp","checkpoint.db")) {
        fclose(log);return 1;
    }
    int dir=open(".",O_RDONLY);
    if(dir<0){fclose(log);return 1;}
    int synced=fsync(dir),dir_closed=close(dir);
    if(synced || dir_closed){fclose(log);return 1;}
    /* Controlled retained-log variant stops retirement after publication. */
    if(!retain_log && (ftruncate(fileno(log),0)||fsync(fileno(log)))) {
        fclose(log);return 1;
    }
    struct stat statbuf;
    ok=fstat(fileno(log),&statbuf)==0 && statbuf.st_size==(retain_log?7:0);
    if(fclose(log)!=0 || !ok) return 1;
    FILE *read=fopen("checkpoint.db","rb");
    if(!read) return 1;
    unsigned char bytes[16];
    ok=fread(bytes,1,sizeof bytes,read)==sizeof bytes &&
       memcmp(bytes,snapshot,sizeof bytes)==0 && fgetc(read)==EOF && !ferror(read);
    if(fclose(read)!=0 || !ok) return 1;
    printf("checkpoint=%" PRIu64 " applied_lsn=%" PRIu64 " wal_bytes=%jd wal_truncated=%d\n",
           get_le(bytes+12,4),get_le(bytes+4,8),(intmax_t)statbuf.st_size,statbuf.st_size==0);
    return 0;
}
```

Output:

```text
checkpoint=10 applied_lsn=3 wal_bytes=0 wal_truncated=1
```

The result prints decoded checkpoint10/LSN3 and actual WAL size zero. The original named files are retained by the runner when KEEP_FILES=1. The first absent directory is .build/files/maintenance-2; every repeated retained run creates a new suffixed sibling and prints Retained program files: followed by its exact path. Existing snapshots, WALs and unrelated files are never reused or removed. A separate retained-log run leaves the same checkpoint but seven old-log bytes. No fixture simulates a power failure or proves a filesystem's durability under every crash. The native-host test tools/check_checkpoint_protocol.py injects known syscall failure returns and checks actual isolated files: old WAL remains seven bytes for temp write/flush/sync, rename, directory sync and truncate failures. After successful truncation followed by final-sync failure the WAL is already zero bytes. A visible renamed snapshot after directory-sync failure is not evidence of durable publication.

**Watch for:** The isolated path check is not a general replacement/locking protocol. Never retire the only old log before a valid checkpoint is safely published under the real storage contract.

**Check:** When may the old log be truncated?

1. Before writing the snapshot to save space
2. After the covering checkpoint is durably published

<details><summary>Answer</summary>

After the covering checkpoint is durably published. Recovery needs at least one complete surviving representation of every acknowledged change.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux run make example EXAMPLE=maintenance-2 KEEP_FILES=1. Read the Retained program files: path. On a first run in an absent .build/files/maintenance-2, run python3 tools/check_checkpoint_fixture.py .build/files/maintenance-2; on repeated runs use the exact printed directory instead. Expect PASS independent checkpoint bytes and WAL length. For an edited variant set value=17; choose Run edited source in Linux, expect checkpoint=17 applied_lsn=3 wal_bytes=0 wal_truncated=1; check the new printed directory with the independent checker and --value 17. Separately set retain_log=true; expect wal_bytes=7 wal_truncated=0; check that new directory with --wal-bytes 7 and the value used. Never edit the original retained files. Each retained launch creates an absent directory; ordinary non-retained runs use a new temporary directory.

**Extend the example:** For a separate future encoded-log and restart project, first define actual transaction records and a decoder, a consistent covering snapshot and explicit recovery-visible paths. Add independent restart expectations and actual supported interruption tests. Here the independent checker validates the SNP1 fixture and literal old-log bytes; controlled return failures do not prove recoverability or durability.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.
- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.

**Optional further reading (internet required):**

- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)
- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)

**Use the documentation (optional):** What is the role of a checkpoint, and can active readers affect reclaiming log data?

<details><summary>Compare your answer</summary>

A checkpoint transfers eligible log changes toward the main database representation. A live reader can still need an older view, so reclaiming log/version data must respect the implementation’s reader rules.

</details>

Native source: `native/examples/maintenance-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=maintenance-2 KEEP_FILES=1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 53.3 Free-page reuse, compaction, and integrity checking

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

## Build it yourself

Verify typed replay, actual isolated checkpoint publication, and bounded generation-tagged reclamation.

1. Run maintenance-1 with changed SET; compare complete/repeat/open/gap/duplicate status and applied positions. On native Linux host or CI run python3 tools/check_checkpoint_protocol.py --compiler gcc, and repeat with clang. Read native/checkpoint-checks/README.md for independent typed replay cases and eleven actual file checks and independent page metadata guards, including controlled syscall failure returns. Browser Linux uses the regular fixture below.
2. Run make example EXAMPLE=maintenance-2 KEEP_FILES=1 in Browser Linux. Verify the first absent .build/files/maintenance-2 with python3 tools/check_checkpoint_fixture.py .build/files/maintenance-2; if it already existed, use the exact new Retained program files: path. Run separate edits for value17 and retained-log stop, verify each new printed directory with --value 17 or --wal-bytes 7 as appropriate, and confirm the earlier artifact is unchanged. No learner database files.
3. Run maintenance-3 and its valid-copy edit; check exact page preservation, retained byte identity, root/snapshot/WAL reuse guards and stale generation. Inspect the native/checkpoint-checks/page_bounds.c independent read/compaction rejection and preserved output tests.
4. Choose Open Browser Linux and run make check-examples PART=11. Extend your own pager and log only after defining complete reachability, publication and retention contracts.

### Check your work

- Only complete matching commits advance applied LSN; explicit open/invalid status preserves the last commit.
- Check the actual checkpoint bytes and old-log retirement after publication; a retained-log variant is a controlled stop, not a crash test. Failure-return tests distinguish file bytes after each stage from durable crash recovery.
- Reject reuse while any modeled dependency remains, and reject old-generation handles after actual reuse. Check valid page ranges before touching bytes.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=11
```

Chapter workspace command: `make chapter CHAPTER=maintenance`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/maintenance
