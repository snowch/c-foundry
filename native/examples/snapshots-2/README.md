# An introduction to MVCC

Complete Linux example, ready to edit and run in the browser terminal.

## 68.2 An introduction to MVCC

Multi-version concurrency control (MVCC) stores multiple committed versions and uses a visibility rule to decide which one a reader sees. It does not by itself solve write conflicts or serializability.

Also editable and runnable inline in the browser course. The sequential owner fixture runs with the inline C17 toolchain; Browser Linux also provides the same native source files. It does not execute concurrent publication or reclamation.

MVCC stores multiple versions; this one-key model contains committed, sorted, nonoverlapping records. visible tests created <= snapshot and either deleted=0 or snapshot<deleted. At 1 the old version first becomes visible; at 3 it ceases to be visible and the new version starts. A gap between intervals is allowed in this static model and represents no visible record. Newest-to-oldest search copies only a visible value; failure leaves the supplied output unchanged. Full MVCC also needs synchronized publication, uncommitted transaction status, multi-row consistency and conflict rules. The helper contract requires increasing creation order, valid nonempty intervals and no overlapping visible intervals for this one key. visible() checks one interval, not the validity of a whole history; snapshot_read trusts that precondition and does not reject overlapping or unsorted arrays. Two individually visible intervals in an overlapping history are not valid alternative versions under this model. A real importer must validate order and nonoverlap separately before admitting history.

### main.c

```c
#include "version.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
    Version versions[]={{10,1,3},{20,3,0}};
    for(uint64_t s=0;s<=4;++s) {
        int out=77;
        bool found=snapshot_read(versions,2,s,&out);
        printf("snapshot=%" PRIu64 " old=%d new=%d found=%d value=%d\n",
            s,visible(&versions[0],s),visible(&versions[1],s),found,out);
    }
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

Output:

```text
snapshot=0 old=0 new=0 found=0 value=77
snapshot=1 old=1 new=0 found=1 value=10
snapshot=2 old=1 new=0 found=1 value=10
snapshot=3 old=0 new=1 found=1 value=20
snapshot=4 old=0 new=1 found=1 value=20
```

The five rows report the exact two visibility flags and lookup outcome. Snapshot 0 has no result and retains 77; 1 and 2 see old=10; 3 and 4 see new=20. Changing the new creation boundary to 4 gives no visible version at 3.

**Modeled history validation policy (not checks implemented by visible)**

| History | Valid under the stated contract? | At sequence 3 |
| --- | --- | --- |
| Adjacent [1,3), [3,open) | Yes | Only second visible |
| Gap [1,3), [4,open) | Yes | No version; output preserved |
| Overlap [1,4), [3,open) | No; rejected by a separate validator if implemented | Both intervals cover3; outside read helper's contract |
| Reversed creation order | No | Do not interpret lookup as valid |

### Visibility flags at every tested boundary

Which exact row has no visible version?

Snapshot0 neither visible; false with value77. Snapshot1 and2 old visible, found value10. Snapshot3 and4 new visible, found value20. The edited gap at3 would find neither.

These are the five actual starter rows. A separate edit delays the new creation to4, creating a gap at3 where the output is preserved.

**Watch for:** Calling a store MVCC does not establish a particular isolation level or automatic conflict detection.

**Check:** Does retaining versions alone guarantee serializable transactions?

1. Yes
2. No

<details><summary>Answer</summary>

No. Visibility, conflict rules, and transaction coordination jointly determine isolation.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/snapshots/2). In main.c change the second record's creation from {20,3,0} to {20,4,0}. Run code: snapshot=3 old=0 new=0 found=0 value=77; snapshot=4 still finds 20. Explain why a visibility gap differs from selecting the newest value. Use the validation table to explain why the adjacent and gap histories are permitted but overlap/reversed order require a separate validator; do not treat the helper's outcome on invalid history as a valid version choice.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.
- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)
- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)

**Use the documentation (optional):** How can a snapshot reader keep seeing an older committed view while another transaction changes data?

<details><summary>Compare your answer</summary>

The implementation retains or reconstructs the reader’s visible version. Read SQLite’s snapshot example as a comparison; the bounded course model has its own visibility and reclamation rules.

</details>

Native source: `native/examples/snapshots-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=snapshots-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

