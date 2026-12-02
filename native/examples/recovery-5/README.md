# Recovery after an interrupted write

Complete Linux example, ready to edit and run in the browser terminal.

## 29.5 Recovery after an interrupted write

Replay only complete valid transactions. A short final record or unfinished transaction does not publish tentative changes in this model.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

recover reads complete eight-byte records from a valid initialized input range. BEGIN opens one transaction, SET replaces pending, matching COMMIT publishes to base. Invalid kind, ID, reserved bytes, illegal BEGIN/COMMIT payload or mismatched lifecycle stops at that record with invalid status. A partial final record reports short tail; exact end with active transaction reports open transaction; a complete committed end reports ok. stop is the start of the unprocessed record or the processed length at exact end. Replay of absolute SET history against the same base is deterministic/idempotent for this bounded model, not general increment/interleaving recovery. There is no checksum or physical crash simulation.

### main.c

```c
#include "wal.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  unsigned char log[40];
  if(!log_record(log,BEGIN_REC,1,0)||!log_record(log+8,SET_REC,1,10)||
     !log_record(log+16,COMMIT_REC,1,0)||!log_record(log+24,BEGIN_REC,2,0)||
     !log_record(log+32,SET_REC,2,99))return 1;
  Replay all=recover(log,sizeof log,0);
  size_t prefix=19;
  if(prefix>sizeof log){puts("invalid prefix");return 0;}
  Replay r=recover(log,prefix,0);
  printf("committed=%" PRIu32 " status=%s stop=%zu\n",all.value,replay_name(all.status),all.stop);
  printf("prefix=%zu value=%" PRIu32 " status=%s stop=%zu\n",prefix,r.value,replay_name(r.status),r.stop);
  return 0;
}
```

### wal.h

```c
#ifndef WAL_H
#define WAL_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <limits.h>
_Static_assert(CHAR_BIT==8,"log requires eight-bit bytes");
enum { BEGIN_REC=1,SET_REC=2,COMMIT_REC=3,LOG_BYTES=8 };
typedef enum { REPLAY_OK,SHORT_TAIL,OPEN_TX,INVALID_RECORD } ReplayStatus;
typedef struct { uint32_t value;size_t stop;ReplayStatus status; } Replay;
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value);
Replay recover(const unsigned char *log,size_t length,uint32_t base);
const char *replay_name(ReplayStatus status);
#endif
```

### wal.c

```c
#include "wal.h"
#include <string.h>

static void put32(unsigned char *out,uint32_t value) {
  for(unsigned i=0;i<4;++i)out[i]=(unsigned char)(value>>(8*i));
}
static uint32_t get32(const unsigned char *in) {
  uint32_t value=0;
  for(unsigned i=0;i<4;++i)value|=(uint32_t)in[i]<<(8*i);
  return value;
}
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value) {
  if(kind<BEGIN_REC||kind>COMMIT_REC||!tx||tx>255||
     (kind!=SET_REC&&value!=0))return false;
  unsigned char bytes[LOG_BYTES]={0};
  bytes[0]=(unsigned char)kind;bytes[1]=(unsigned char)tx;put32(bytes+4,value);
  memcpy(out,bytes,LOG_BYTES);
  return true;
}
Replay recover(const unsigned char *log,size_t length,uint32_t base) {
  unsigned active=0;uint32_t pending=base;
  size_t at=0;
  while(length-at>=LOG_BYTES){
    const unsigned char *r=log+at;
    uint32_t value=get32(r+4);
    if(!r[1]||r[2]||r[3]||(r[0]!=SET_REC&&value!=0))
      return (Replay){base,at,INVALID_RECORD};
    if(r[0]==BEGIN_REC){
      if(active)return (Replay){base,at,INVALID_RECORD};
      active=r[1];pending=base;
    }else if(r[0]==SET_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      pending=value;
    }else if(r[0]==COMMIT_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      base=pending;active=0;
    }else return (Replay){base,at,INVALID_RECORD};
    at+=LOG_BYTES;
  }
  return (Replay){base,at,at!=length?SHORT_TAIL:active?OPEN_TX:REPLAY_OK};
}
const char *replay_name(ReplayStatus status) {
  const char *names[]={"ok","short tail","open transaction","invalid record"};
  return names[status];
}
```

**Predict before running:** What first prefix length publishes value 10?

Output:

```text
committed=10 status=open transaction stop=40
prefix=19 value=0 status=short tail stop=16
```

Bytes [0,24) contain BEGIN1, SET10, COMMIT1. The next sixteen contain BEGIN2 and SET99 with no COMMIT, so value remains 10 and status open transaction. Prefix length 19 ends after only three bytes of the first COMMIT; no commit was applied, value 0, stop16.

**Original first transaction’s visibility boundary**

| Prefix bytes | Recover value | Status |
| --- | --- | --- |
| 19 | 0 | short tail |
| 23 | 0 | short tail |
| 24 | 10 | ok |
| 25 | 10 | short tail |
| 40 | 10 | open transaction |

### Replay complete SET commits and ignore the unfinished transaction

Original log: committed value 10, then tentative value 99.

The original 40-byte log contains BEGIN1, SET10, COMMIT1, then BEGIN2 and SET99 without COMMIT2. Full replay returns 10 with open transaction status. A prefix of 19 bytes contains only a partial COMMIT1, so returns 0 with short tail.

In-memory prefix replay of absolute SET records; no physical crash, storage ordering or durability guarantee.

**Watch for:** Ignoring a torn tail is not a general policy for silently skipping corruption in the middle of a log.

**Check:** In the redo-log model, is a SET record alone enough to publish a transaction?

1. No, a valid matching COMMIT is required
2. Yes

<details><summary>Answer</summary>

No, a valid matching COMMIT is required. Tentative state remains separate until the commit boundary.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recovery/5). Change prefix=19 to prefix=24. Predict value=10 status=ok stop=24. Identify COMMIT occupying offsets 16–23. Repeat independently for 23,25 and40; inspect status as well as value.

**Extend the example:** Use the independent prefix fixture with all byte prefixes of two committed transactions and an incomplete third. Invalid full records report their stopping offsets and retain only earlier committed values. This models a byte prefix, not torn sectors or reordered writes. Trace checkpoint 7 at lengths 30, 34, 44 and 46. Use the declared record boundaries and predict named rows, tail status, commit count and stop offset before revealing the independent answers.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.
- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.

**Optional further reading (internet required):**

- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)
- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)

Native source: `native/examples/recovery-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recovery-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

