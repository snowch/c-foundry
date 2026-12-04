# Snapshot reads

Complete Linux example, ready to edit and run in the browser terminal.

## 59.1 Snapshot reads

A snapshot read chooses versions according to a stable committed-time boundary, not according to the latest value at each statement.

Also editable and runnable inline in the browser course. The sequential owner fixture runs with the inline C17 toolchain; Browser Linux also provides the same native source files. It does not execute concurrent publication or reclamation.

Version 10 is visible from committed sequence 1 inclusive to 3 exclusive. Version 20 is created at sequence 3 and deleted=0 means open-ended. The records are for one key, sorted by creation with nonoverlapping intervals. The helper searches newest to oldest, returns a copied int only on success and preserves the live writable output object if no version is visible. Snapshot 0 precedes creation; snapshot 2 sees 10; snapshot 3 sees 20. These are committed sequence numbers, not wall-clock time. This helper trusts the owner's valid version history; it is not a parser or concurrent publisher.

### main.c

```c
#include "version.h"
#include <stdio.h>

int main(void) {
    Version versions[]={{10,1,3},{20,3,0}};
    int absent=77,old=0,current=0;
    bool missing=!snapshot_read(versions,2,0,&absent);
    if(!snapshot_read(versions,2,2,&old) ||
       !snapshot_read(versions,2,3,&current)) return 1;
    printf("snapshot0_missing=%d preserved=%d\n",missing,absent==77);
    printf("snapshot2=%d snapshot3=%d\n",old,current);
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
snapshot0_missing=1 preserved=1
snapshot2=10 snapshot3=20
```

The first lookup finds no version and preserves the sentinel 77. The two subsequent successful lookups choose different records at the boundary 3. The private snapshot number determines visibility, not the current source edit or execution speed.

### Choose a committed version interval

Why does the boundary at sequence 3 change the result?

At sequence0 neither interval covers the read, so false preserves 77. At2 the 10 interval covers the read; at3 the open 20 interval begins.

Creation is inclusive; deletion is exclusive. These are committed sequence numbers, not wall-clock time. Values come from the original supplied model.

**Watch for:** A snapshot timestamp must refer to a known committed state; wall-clock comparisons alone do not establish commit order.

**Check:** In the original model, value 10 is superseded by 20 at timestamp 3. What does a reader fixed at snapshot timestamp 2 see?

1. Ten
2. Twenty

<details><summary>Answer</summary>

Ten. Its visibility boundary remains fixed rather than advancing between reads.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/snapshots/1). In main.c change the second version's value from 20 to 25. Run code: snapshot0_missing=1 preserved=1; snapshot2=10 snapshot3=25. The old snapshot's interval is unchanged, so it still selects 10.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.
- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)
- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)

Native source: `native/examples/snapshots-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=snapshots-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

