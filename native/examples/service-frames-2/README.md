# Consume coalesced frames and reject invalid length

Complete Linux example, ready to edit and run in the browser terminal.

## 73.2 Consume coalesced frames and reject invalid length

One read can hold two frames and part of the next.

The actual decoder stops at one frame and reports the exact number of consumed bytes. Feed the remainder from the same input buffer. A malformed length poisons this decoder: close, do not try to guess a boundary. Here two simple byte payloads exercise framing independently of SQL semantics; neither is dispatched to the DB. Complete the learner module at [checkpoint 16](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-sixteen). This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.

### main.c

```c
#include "../../projects/tinydb/service.h"
#include <stdio.h>
#include <string.h>
int main(void){
    const unsigned char bytes[]={0,1,'X',0,1,'Y',0,129};
    DbFrameDecoder d={0};DbServicePayload p={0};size_t consumed=0,offset=0;
    for(size_t i=0;i<2;++i){
        if(db_frame_feed(&d,bytes+offset,sizeof bytes-offset,&consumed,&p)!=FRAME_READY)return 1;
        offset+=consumed;printf("frame%zu consumed=%zu value=%c\n",i+1,consumed,p.bytes[0]);
    }
    DbFrameStatus last=db_frame_feed(&d,bytes+offset,sizeof bytes-offset,&consumed,&p);
    printf("invalid=%d consumed=%zu preserved=%c\n",last==FRAME_INVALID,consumed,p.bytes[0]);
}
```

### reference_service.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/service.c"
```

**Predict before running:** Explain why invalid trailing length does not modify a prior result.

Output:

```text
frame1 consumed=3 value=X
frame2 consumed=3 value=Y
invalid=1 consumed=2 preserved=Y
```

Two independent frames each use three bytes. The remaining two-byte 129 length rejects without overwriting the copied payload.

**Watch for:** Length zero and 129 are invalid before copying a payload. Never scan forward looking for a new header after invalid length.

**Check:** What happens to the previous completed payload when the third length is invalid?

1. It is reset before validation.
2. The decoder discards the old result and scans for another header.
3. It remains Y; the stream is invalid and must stop.

<details><summary>Answer</summary>

It remains Y; the stream is invalid and must stop.. No result publishes on invalid framing.

</details>

**Try:** Edit the example in Browser Linux.  Change the second payload Y to Z. Predict the last preserved value Z.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/service-frames-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=service-frames-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

