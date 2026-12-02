# Write-ahead logging

Complete Linux example, ready to edit and run in the browser terminal.

## 29.4 Write-ahead logging

A write-ahead protocol requires dependent log records to be durable before dependent data pages, and synchronization of the matching commit before durable acknowledgement.

The redo record is eight bytes: kind at 0, nonzero ID at 1, reserved zero bytes 2–3, and little-endian uint32_t at 4–7. BEGIN/COMMIT have zero payload; encoder checks kind/ID and field policy. POSIX sync_log calls fwrite, fflush (C buffered output to host) and fsync(fileno(f)) in that order; fileno obtains the stream’s descriptor. Failure short-circuits later calls. The starter writes 24 bytes to a temporary stream and checks exact readback, EOF, replay and fclose before its success line. This checks actual readback bytes on the supported host/guest, not persistent named recovery after a crash or physical durability. A real protocol must specify persistent path, log/data ordering, failures and acknowledgements; no data page is written here.

### main.c

```c
#include "wal.h"
#include "sync.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>

int main(void) {
  FILE *f=tmpfile();
  if(!f)return 1;
  unsigned char bytes[24],readback[24];
  if(!log_record(bytes,BEGIN_REC,1,0)||!log_record(bytes+8,SET_REC,1,42)||
     !log_record(bytes+16,COMMIT_REC,1,0)||
     !sync_log(f,bytes,sizeof bytes,&posix_ops)||
     fseek(f,0,SEEK_SET)!=0||
     fread(readback,1,sizeof readback,f)!=sizeof readback||
     fgetc(f)!=EOF||ferror(f)) {fclose(f);return 1;}
  Replay r=recover(readback,sizeof readback,0);
  bool equal=memcmp(bytes,readback,sizeof bytes)==0;
  if(fclose(f)!=0||!equal||r.status!=REPLAY_OK)return 1;
  printf("sync_calls_succeeded readback=%d value=%" PRIu32 "\n",equal,r.value);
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

### sync.h

```c
#ifndef SYNC_H
#define SYNC_H
#include <stdbool.h>
#include <stdio.h>
#include <stddef.h>
typedef struct {
  bool (*write)(FILE*,const unsigned char*,size_t);
  bool (*flush)(FILE*);
  bool (*sync)(FILE*);
} SyncOps;
extern const SyncOps posix_ops;
bool sync_log(FILE *f,const unsigned char *bytes,size_t n,const SyncOps *ops);
#endif
```

### sync.c

```c
#define _POSIX_C_SOURCE 200809L
#include "sync.h"
#include <unistd.h>

static bool write_all(FILE *f,const unsigned char *data,size_t n) {return fwrite(data,1,n,f)==n;}
static bool flush_all(FILE *f) {return fflush(f)==0;}
static bool sync_file(FILE *f) {return fsync(fileno(f))==0;}
const SyncOps posix_ops={write_all,flush_all,sync_file};
bool sync_log(FILE *f,const unsigned char *bytes,size_t n,const SyncOps *ops) {
  return ops->write(f,bytes,n)&&ops->flush(f)&&ops->sync(f);
}
```

**Predict before running:** Which buffer does recover receive after the stream checks?

Output:

```text
sync_calls_succeeded readback=1 value=42
```

BEGIN, SET42, COMMIT encode 24 bytes. All write/flush/sync calls must succeed before seeking back and reading those same bytes. Recovery receives the readback array, not the original encoding buffer; successful close and equal bytes precede the success line.

**Actual checked temporary-stream path**

| Stage | Bytes or state | Check |
| --- | --- | --- |
| Encode | 24 bytes | three valid records |
| Write / flush / sync | temporary stream | all return success |
| Seek / read | readback array | 24 equal bytes and EOF |
| Replay / close | value 42 | status ok and successful close |

**Watch for:** fflush alone moves bytes to the operating-system interface; it is not equivalent to a platform durable-sync operation.

**Check:** When may a durable commit be acknowledged under this protocol?

1. Immediately after writing a private memory copy
2. After its required log synchronization succeeds

<details><summary>Answer</summary>

After its required log synchronization succeeds. Recovery must be able to find a durable commit record before success is promised.

</details>

**Try:** Edit the example in Browser Linux.  Open native/examples/recovery-4/main.c in Browser Linux, change SET_REC,1,42 to SET_REC,1,17, and Run edited source in Linux. Predict sync_calls_succeeded readback=1 value=17, conditional on successful calls.

**Extend the example:** Run the native contract: injected write/flush/sync failures stop the sequence without successful acknowledgement; an independent named temporary fixture is closed, reopened, read and replayed. These are controlled tests, not a physical crash simulation. For checkpoint 7, list what enters db_load and what bytes enter replay. Identify which operation checks a real stream and which one checks a prepared in-memory prefix.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.
- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.
- [Read fsync(2)](../../manuals/fsync.2.txt) (included) — Compare an OS synchronization request with C stream flushing; read filesystem-specific limitations.

**Optional further reading (internet required):**

- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)
- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)

**Use the documentation (optional):** Does a successful fflush alone establish that a committed record survives power loss?

<details><summary>Compare your answer</summary>

No. fflush addresses C stream buffering. Durable commit needs a host/storage protocol and explicit failure assumptions; read how the reference separates these layers.

</details>

Native source: `native/examples/recovery-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recovery-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

