# A portable binary record format

Complete Linux example, ready to edit and run in the browser terminal.

## 10.6 A portable binary record format

A portable record format starts with a written specification and a decoder that rejects malformed input. An exact-size record is a useful first step before the database introduces pages and variable-length values.

Also editable and runnable inline in the browser course. This example uses an array of ten bytes. The native project also checks a temporary file. Use a work archive to preserve files you create in Browser Linux.

The record has ten bytes. Offsets 0 and 1 store ASCII C and F. Offset 2 stores version 1. Offset 3 is reserved and must be zero. Offsets 4 through 7 store a little-endian uint32_t ID. Offsets 8 and 9 store a little-endian uint16_t score. Use eight-bit bytes and live input and output objects. encode requires ten writable bytes. decode checks the length and header before reading the payload and assigns the output record only after those checks.

### main.c

```c
#include <stdio.h>
#include <stdint.h>
#include <inttypes.h>
#include <stdbool.h>
#include <limits.h>

typedef struct { uint32_t id; uint16_t score; } Record;

void encode(unsigned char out[10], Record row) {
    out[0] = 0x43; out[1] = 0x46; out[2] = 1; out[3] = 0;
    for (unsigned i = 0; i < 4; i++) out[4 + i] = (unsigned char)(row.id >> (i * 8));
    out[8] = (unsigned char)row.score;
    out[9] = (unsigned char)(row.score >> 8);
}

bool decode(const unsigned char *bytes, size_t length, Record *out) {
    if (length != 10 || bytes[0] != 0x43 || bytes[1] != 0x46 ||
        bytes[2] != 1 || bytes[3] != 0) return false;
    Record row = {0, 0};
    for (unsigned i = 0; i < 4; i++) row.id |= (uint32_t)bytes[4 + i] << (i * 8);
    row.score = (uint16_t)((uint16_t)bytes[8] | ((uint16_t)bytes[9] << 8));
    *out = row;
    return true;
}

int main(void) {
    if (CHAR_BIT != 8) return 1;
    Record original = {513, 90}, restored;
    unsigned char bytes[10];
    encode(bytes, original);
    if (!decode(bytes, sizeof bytes, &restored)) return 1;
    printf("id=%" PRIu32 " score=%" PRIu16 "\n", restored.id, restored.score);
    bytes[2] = 2;
    printf("bad version=%d\n", !decode(bytes, sizeof bytes, &restored));
    return 0;
}
```

**Predict before running:** What ten bytes would store ID 514 and score 95, and which byte controls version rejection?

Output:

```text
id=513 score=90
bad version=1
```

For ID 513 and score 90, the specified bytes are 43 46 01 00 01 02 00 00 5a 00. encode fills the array and decode reconstructs both fields. Changing byte 2 to 2 makes the version check reject the next decode. The second output line reports rejection. The binary-record project verifies independent byte fixtures and a temporary-file round trip.

### Each field has an explicit byte range

Where do the decoder’s version, ID, and score come from?

The ten-byte record begins with hexadecimal 43 46, the ASCII magic CF. Offset 2 holds version 01 and offset 3 is reserved 00. Offsets 4 through 7 hold the little-endian ID 513 as 01 02 00 00. Offsets 8 and 9 hold the little-endian score 90 as 5a 00. Changing offset 2 to 02 makes the version unsupported and the decoder rejects the record.

Each box is one byte, shown in hexadecimal. The ID starts at byte 4; the score starts at byte 8. The format requires 8-bit bytes and the exact-width integer types in the code.

**Watch for:** Do not silently accept a format version you cannot interpret. Also, a round trip alone can miss a shared mistake in encoder and decoder, so test against independently specified byte fixtures.

**Check:** Why test a known byte fixture as well as a round trip?

1. Encoder and decoder could share the same mistake
2. Round trips never exercise decoding

<details><summary>Answer</summary>

Encoder and decoder could share the same mistake. A fixed independently defined representation catches errors that two mutually consistent functions can hide.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/files-bytes/6). Change Record original = {513, 90} to {514, 95}. Write down the ten expected hexadecimal bytes, then choose Run code. Compare the decoded id= and score= fields and the bad version= result.

**Extend the example:** After the bad version printf, repeat the id and score printf with the same restored record. Predict those two fields after rejection. Use the binary-record project to test the byte fixture independently of an encode-then-decode check.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/files-bytes-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

