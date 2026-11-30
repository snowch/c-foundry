# Serializing rows without dumping raw structs

Complete Linux example, ready to edit and run in the browser terminal.

## 25.2 Serializing rows without dumping raw structs

Encode the specified fields and bytes, not a C struct’s object representation.

Also editable and runnable inline in the browser course. Run the focused codec in the browser or GCC. Reset loads the current source tabs; Undo replacement recovers an earlier runnable single-file draft.

A 40-byte record stores the little-endian uint32_t ID at offsets 0–3, a 32-byte nonempty terminated name at 4–35, and little-endian score at 36–39. encode_row checks fields, clears all output bytes, copies only the name bytes before NUL and encodes the two numbers. decode_row first checks exact size and validity, builds a local Row and assigns only on success. It accepts any bytes after the first name NUL and normalizes the unused suffix to zeros in the decoded Row; it does not validate UTF-8. The encoder/decoder assume valid nonoverlapping pointers with space for the stated record/Row. Eight-bit bytes and uint32_t are required. Inspect codec.c for the helpers. In checkpoint 3, explicitly encode the positive ID as four big-endian bytes, the score and name length as one byte each, followed by exactly the declared nonzero name bytes. The C row has an in-memory terminator; the file does not store it. Inspect the small fixture and predict the independent record before implementing.

### A file format chooses its byte order

The same unsigned value can be encoded independently of host layout.

Encoding the value 513 as an unsigned four-byte little-endian field produces bytes 01, 02, 00, 00 in hexadecimal at offsets 0, 1, 2, and 3. The least significant byte is first. A decoder reconstructs 1 plus 2 times 256, giving 513; it does not copy a raw host struct.

Illustrative uint32_t field in a format requiring 8-bit bytes. This is not the complete row or file header.

### main.c

```c
#include "codec.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  Row row = {513, "Ada", 90}, copy = {0};
  unsigned char bytes[ROW_BYTES];
  if (!encode_row(bytes,&row) || !decode_row(bytes,sizeof bytes,&copy)) return 1;
  printf("id_bytes=%u,%u,%u,%u row=%" PRIu32 ":%s:%" PRIu32 "\n",
         (unsigned)bytes[0],(unsigned)bytes[1],(unsigned)bytes[2],(unsigned)bytes[3],
         copy.id,copy.name,copy.score);
  return 0;
}
```

### codec.h

```c
#ifndef CODEC_H
#define CODEC_H
#include <limits.h>
#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>
_Static_assert(CHAR_BIT == 8, "TDB1 requires eight-bit bytes");
enum { ROW_BYTES = 40, HEADER_BYTES = 8 };
typedef struct {
  uint32_t id;
  char name[32];
  uint32_t score;
} Row;
bool encode_row(unsigned char *out, const Row *row);
bool decode_row(const unsigned char *in, size_t n, Row *out);
#endif
```

### codec.c

```c
#include "codec.h"
#include <string.h>

void put32(unsigned char *out, uint32_t value) {
  for (unsigned i = 0; i < 4; ++i)
    out[i] = (unsigned char)(value >> (8 * i));
}
uint32_t get32(const unsigned char *in) {
  uint32_t value = 0;
  for (unsigned i = 0; i < 4; ++i)
    value |= (uint32_t)in[i] << (8 * i);
  return value;
}
bool encode_row(unsigned char *out, const Row *row) {
  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])
    return false;
  memset(out, 0, ROW_BYTES);
  put32(out, row->id);
  memcpy(out + 4, row->name, strlen(row->name));
  put32(out + 36, row->score);
  return true;
}
bool decode_row(const unsigned char *in, size_t n, Row *out) {
  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)
    return false;
  Row row = {0};
  row.id = get32(in);
  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));
  row.score = get32(in + 36);
  *out = row;
  return true;
}
```

**Predict before running:** Which of the four ID bytes is nonzero for 513?

Output:

```text
id_bytes=1,2,0,0 row=513:Ada:90
```

ID 513 is 0x00000201, encoded as 01 02 00 00 in hex. On the supported ASCII-compatible target Ada starts 41 64 61 00; the suffix is zero through offset 35. Score 90 stores 5a 00 00 00. Console displays the decimal ID bytes and decoded row, not the entire record.

**Watch for:** A round trip alone can hide matching encoder/decoder bugs; also compare independently specified bytes.

**Check:** Does the specified 40-byte row encoding depend on sizeof(Row)?

1. Yes
2. No

<details><summary>Answer</summary>

No. Its forty bytes are specified by offsets, independent of struct padding.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/persistence/2). Change ID 513 to 258. Predict id_bytes and the decoded row. Run and explain the little-endian order. Expected decimal bytes are 2,1,0,0.

**Extend the example:** Restore the starter. Add a hex dump before return: for (size_t i=0; i<ROW_BYTES; ++i) printf("%02x ", (unsigned)bytes[i]); then puts("");. Compare with independent byte ranges for ID, name, score. Test 31-byte name, invalid zero ID, unterminated name, maximum score and rejected decode using the workshop fixture.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

**Use the documentation (optional):** Why does an on-disk format document field widths and byte order rather than sizeof a host struct?

<details><summary>Compare your answer</summary>

Readers on different targets must interpret the same bytes. Host padding, alignment, integer widths, and byte order can differ; an explicit format separates those choices from the C object layout.

</details>

Native source: `native/examples/persistence-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=persistence-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

