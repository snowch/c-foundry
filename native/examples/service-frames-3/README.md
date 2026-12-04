# Encode exact copied response fields

Complete Linux example, ready to edit and run in the browser terminal.

## 73.3 Encode exact copied response fields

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

