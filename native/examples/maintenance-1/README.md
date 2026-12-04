# Extending the write-ahead log

Complete Linux example, ready to edit and run in the browser terminal.

## 60.1 Extending the write-ahead log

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

