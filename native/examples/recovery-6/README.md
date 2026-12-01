# Browser storage guarantees and their limits

Complete Linux example, ready to edit and run in the browser terminal.

## 29.6 Browser storage guarantees and their limits

A portable log replay algorithm is distinct from a browser host’s storage, completion and failure rules.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

This program replays a prepared in-memory byte array with and without its COMMIT; it makes no file write or IndexedDB/OPFS call. A host adapter must define storage ownership, successful completion, quota/error handling, restart recovery and acknowledgement before claiming durability. Lesson marks, editor drafts, inline temporary files, the browser-backed command workspace, Browser Linux guest files and exported copies are separate product data/lifetimes. Prior workspace transfer does not implement a C WAL or prove physical power-loss recovery.

### main.c

```c
#include "wal.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  unsigned char log[24];
  if(!log_record(log,BEGIN_REC,1,0)||!log_record(log+8,SET_REC,1,7)||
     !log_record(log+16,COMMIT_REC,1,0))return 1;
  size_t prefix=16;
  if(prefix>sizeof log){puts("invalid prefix");return 0;}
  Replay before=recover(log,prefix,0),after=recover(log,sizeof log,0);
  printf("prefix=%zu value=%" PRIu32 " status=%s after_commit=%" PRIu32 " status=%s\n",
         prefix,before.value,replay_name(before.status),after.value,replay_name(after.status));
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

**Predict before running:** Before the COMMIT record is complete, can a changed tentative value become visible?

Output:

```text
prefix=16 value=0 status=open transaction after_commit=7 status=ok
```

BEGIN and SET7 fill the first sixteen bytes but do not publish; all 24 bytes include COMMIT and publish 7. Both replays use only memory. No browser storage is tested.

**Watch for:** Do not label a successful browser download or a saved editor draft as an atomic database transaction.

**Check:** Does saving lesson progress in localStorage make a C program’s log durable?

1. Yes
2. No

<details><summary>Answer</summary>

No. Lesson progress is unrelated to the C log and its host persistence protocol.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recovery/6). Change SET_REC,1,7 to SET_REC,1,12. Predict prefix value 0 and after_commit=12. Restore and choose prefix 15,16,23,24 in separate runs; only the complete commit publishes.

**Extend the example:** Design a host adapter naming file/log owner, acknowledgement boundary, quota errors, restart and export behavior. Do not claim a guarantee until it is implemented and verified under that host’s failure contract. Save your seven current guest modules and restore them in a separate fresh guest. Run the recovery contract again. A restored work archive verifies this course's exchange path. Actual database crash guarantees require separate storage tests.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.
- Course notes: WebAssembly concepts (included in the explanation above) — Distinguish source code, a Wasm module, and the host/runtime that supplies its environment.

**Optional further reading (internet required):**

- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)
- [WebAssembly concepts](https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts)

Native source: `native/examples/recovery-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recovery-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

