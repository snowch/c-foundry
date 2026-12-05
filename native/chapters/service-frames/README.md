# Chapter 77: Bounded TinyDB wire frames

Part 11: Advanced TinyDB. Teaching baseline: C17.

Use the actual portable codec of the final bounded local TinyDB service. It validates copied bytes and reports exactly one complete frame, independent of socket reads and native data layout.

## Outcomes

- Track partial header and payload across arbitrary splits.
- Stop at a complete frame and preserve remaining bytes for the next frame.
- Encode and decode exact copied row/status bytes, not a native struct.

## 77.1 Split a validated request frame

An arbitrary stream read need not contain a complete frame.

Revisit [local socketpair and directional shutdown](https://snowch.github.io/c-foundry/#/chapter/os-ipc/2) and partial I/O in [file descriptors](https://snowch.github.io/c-foundry/#/chapter/os-fd-io/2). Supported codec targets have CHAR_BIT=8 and uint32_t. The actual service header has two big-endian octets and payload 1..128, distinct from the prerequisite small one-byte frame. One complete SQL SELECT has 34 bytes. Keep one decoder per stream; the first call consumes only a header part or partial body, the next publishes complete copied text. The learner must retain unconsumed following bytes. Complete the learner module at [checkpoint 16](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-sixteen). This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.

### main.c

```c
#include "../../projects/tinydb/service.h"
#include <stdio.h>
#include <string.h>
int main(void){
    const unsigned char wire[]="\0\x22""SELECT * FROM people WHERE id = 8;";
    const size_t cut=1;
    DbFrameDecoder d={0};DbServicePayload p={0};size_t used=0;
    DbFrameStatus first=db_frame_feed(&d,wire,cut,&used,&p);
    printf("first_more=%d first_used=%zu published=%zu\n",first==FRAME_MORE,used,p.length);
    DbFrameStatus second=db_frame_feed(&d,wire+cut,sizeof wire-1-cut,&used,&p);
    printf("ready=%d next_used=%zu payload=%zu eof=%d\n",second==FRAME_READY,used,p.length,db_frame_eof(&d)==FRAME_EOF);
}
```

### reference_service.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/service.c"
```

**Predict before running:** Explain the unchanged completed payload despite a different split.

Output:

```text
first_more=1 first_used=1 published=0
ready=1 next_used=35 payload=34 eof=1
```

Cut1 consumes the first length octet; 35 bytes remain. No output before completion. The completed frame does not include a wire terminator.

**Watch for:** Do not assume one read equals one statement. Append the local terminator only after a complete payload with no embedded NUL.

**Check:** After reading only the first of two length bytes, what can be published?

1. The first length byte is a complete zero-length request.
2. Nothing; retain the partial header.
3. A successful SELECT acknowledgement.

<details><summary>Answer</summary>

Nothing; retain the partial header.. Only FRAME_READY publishes a payload.

</details>

**Try:** Edit the example in Browser Linux.  Change cut=1 to cut=3. Predict first_used=3, next_used=33, payload=34.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/service-frames-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=service-frames-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 77.2 Consume coalesced frames and reject invalid length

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

## 77.3 Encode exact copied response fields

A response has an explicit wire code and optional copied row.

SELECT_OK is code 01, ID four big-endian octets, score, name length, then name bytes. Non-SELECT responses are status-only. The exact expected bytes for (8,Lin,10) are independent of C layout; portable decode validates all fields and exact length before replacing output. No native padding or enum bytes are sent. Complete the learner module at [checkpoint 16](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-sixteen). This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.

### main.c

```c
#include "../../projects/tinydb/service.h"
#include <stdio.h>
#include <string.h>
int main(void){
    DbServiceResponse response={.code=WIRE_SELECT_OK,.row={8,"Lin",10}},copy={0};
    DbServicePayload p={0};DbServiceFrame f={0};
    if(!db_response_encode(&response,&p)||!db_frame_encode(&p,&f)||!db_response_decode(&p,&copy))return 1;
    for(size_t i=0;i<f.length;++i)printf("%s%02x",i?" ":"",(unsigned)f.bytes[i]);
    printf("\nrow=%d,%s,%d\n",copy.row.id,copy.row.name,copy.row.score);
}
```

### reference_service.c

```c
/* Explicit worked comparison, not the learner project. */
#include "../../projects/tinydb/.reference/service.c"
```

**Predict before running:** Distinguish the header length from the score byte.

Output:

```text
00 0a 01 00 00 00 08 0a 03 4c 69 6e
row=8,Lin,10
```

Payload length is ten, so 00 0a. The two 0a bytes have different meanings: the header length and score10. The last three ASCII octets spell Lin.

**Literal SELECT response field layout**

| Octets (hex) | Meaning |
| --- | --- |
| 00 0a | Payload extent 10 |
| 01 | SELECT_OK |
| 00 00 00 08 | ID8 |
| 0a | Score10 |
| 03 4c 69 6e | Three copied name bytes |

**Watch for:** Do not serialize sizeof(DbRow). An INVALID response has no row bytes.

**Check:** If the score changes to 11, which bytes change?

1. Only the score payload byte (0a→0b).
2. The length header becomes 00 0b as well.
3. The ID and code bytes must change too.

<details><summary>Answer</summary>

Only the score payload byte (0a→0b).. One score octet changes; the encoded row extent stays ten.

</details>

**Try:** Edit the example in Browser Linux.  Change score10 to 11. Predict the second 0a becomes 0b; decoded row=8,Lin,11.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

**Use the documentation (optional):** Why check decoded wire ID against the host INT_MAX?

<details><summary>Compare your answer</summary>

Four wire octets are not necessarily representable as an int. Validate before converting and publishing the copied row.

</details>

Native source: `native/examples/service-frames-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=service-frames-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Implement and test the actual portable service codec.

1. Write literal frame/response bytes for the example SELECT and score edit before running.
2. Implement db_frame_feed, db_frame_eof and db_response_encode/decode in your own service.c without native struct bytes.
3. Compare all split positions, complete/coalesced and invalid lengths. On POSIX run the actual learner project; initially later transport tests remain unfinished.

### Check your work

- Complete outputs only at validated frame/response boundaries; no unconsumed bytes lost.
- Portable codec remains usable without POSIX and malformed lengths do not dispatch.

Audit command (checks the documented portable target, not every extension):

```sh
make project PROJECT=tinydb-service
```

Chapter workspace command: `make chapter CHAPTER=service-frames`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/service-frames
