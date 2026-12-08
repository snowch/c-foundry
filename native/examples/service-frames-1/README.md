# Split a validated request frame

Complete Linux example, ready to edit and run in the browser terminal.

## 78.1 Split a validated request frame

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
