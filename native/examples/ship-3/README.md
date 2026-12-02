# Fault injection and recovery tests

Complete Linux example, ready to edit and run in the browser terminal.

## 30.3 Fault injection and recovery tests

A deterministic interruption test checks which byte prefixes contain a complete commit. This models prefixes, not actual crashes. The assembled application delegates recovery to your accepted replay module and rebuilds access snapshots after committed changes.

Also editable and runnable inline in the browser course. Run the deterministic fixture here or with native GCC. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

The independent 24-byte fixture uses BEGIN1, SET42, COMMIT1. At every prefix 0 through 24, compare recovered value, explicit status and processed offset with the independently stated contract: zero before length24, committed score at 24; incomplete record versus open transaction versus complete boundary. It does not simulate reordered writes, device faults, complete-record corruption, physical power loss or acknowledgement delivery. A complete recoverable commit can exist without a client receiving acknowledgement.

### main.c

```c
#include "wal.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  const unsigned char log[24]={[0]=1,[1]=1,[8]=2,[9]=1,[12]=42,[16]=3,[17]=1};
  const uint32_t expected_commit=42;
  for(size_t n=0;n<=sizeof log;++n){
    uint32_t expected=n<24?0:expected_commit;
    ReplayStatus status=n%8?SHORT_TAIL:n%24?OPEN_TX:REPLAY_OK;
    Replay got=recover(log,n,0);
    if(got.value!=expected||got.status!=status||got.stop!=n-n%8){
      printf("FAIL prefix=%zu expected=%" PRIu32 " actual=%" PRIu32 " status=%s\n",
             n,expected,got.value,replay_name(got.status));return 1;
    }
  }
  puts("25 interruption boundaries passed");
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

**Predict before running:** Which prefix first contains the complete COMMIT?

Output:

```text
25 interruption boundaries passed
```

Offsets 0–7 contain BEGIN, 8–15 SET, 16–23 COMMIT. Prefix length23 is missing one COMMIT byte, so cannot publish. The pass line follows all 25 independent status/value/offset assertions.

**Original committed transaction’s prefix boundaries**

| Prefix length | Last complete record(s) | Value | Status |
| --- | --- | --- | --- |
| 0 | none | 0 | ok |
| 8 | BEGIN | 0 | open transaction |
| 16 | SET | 0 | open transaction |
| 23 | partial COMMIT not processed | 0 | short tail |
| 24 | COMMIT | 42 | ok |

**Watch for:** Killing a process at one convenient point does not cover all interruption boundaries.

**Check:** In the original 24-byte transaction log, which prefixes may recover the committed value 42?

1. Only the prefix containing the full commit record
2. Every prefix containing the SET value

<details><summary>Answer</summary>

Only the prefix containing the full commit record. Uncommitted records cannot establish acknowledged transaction state.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/ship/3). Change only byte initializer [12]=42 to [12]=17. Predict and run the named failure at prefix 24 because the separate expected_commit remains 42. Then independently specify the new expected value 17 and update expected_commit; rerun. Keep a baseline test for 42 in a separate case.

**Extend the example:** Use the previous recovery workshop’s native/chapters/recovery/wal-contract.c for two committed transactions and an incomplete third, all byte prefixes and invalid full-record statuses. These are controlled in-memory tests, not durable failure certification.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.
- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.

**Optional further reading (internet required):**

- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)
- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)

**Use the documentation (optional):** Can a finite fault-injection test prove durability for every filesystem and device?

<details><summary>Compare your answer</summary>

No. It checks modeled failures on selected targets. Publish the tested failure model and retain independent invariants; stronger storage guarantees need additional evidence.

</details>

Native source: `native/examples/ship-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

