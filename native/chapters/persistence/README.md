# Chapter 25: Persistent storage

Part 5: Build TinyDB. Teaching baseline: C17.

Define the bytes of a file independently of struct layout. Save and load a bounded flat TDB1 record file, then learn a separate fixed-page addressing abstraction. Loading validates a temporary table before replacing live rows. These are separate teaching components, not a paged database or a crash-durable transaction protocol; the bundled TinyDB CLI and later portability target have their own contracts. Apply the same byte-contract reasoning to your own TinyDB table and query modules in portable save/load checkpoint 3.

## Outcomes

- Document a versioned little-endian record format.
- Read and write bounded fixed-size pages.
- Reject truncated, corrupt, duplicate-key, and trailing input without replacing live state.
- Implement portable save and validated load in the existing learner-owned TinyDB project.

## 25.1 Encoding a file header and schema

A header is a small byte sequence at the start of a file that identifies its format and supplies information for reading it. Unsupported versions require rejection or an explicit migration.

Also editable and runnable inline in the browser course. Run and change the format example here. The same source also builds with a native C17 toolchain.

The header has eight bytes: offsets 0–3 are magic TDB1 (54 44 42 31 hexadecimal); offset 4 is version 1; offset 5 is record width 40 decimal (0x28); offset 6 is row count, at most eight; offset 7 is reserved zero. For n records the complete flat file needs 8 + 40n bytes. This example checks CHAR_BIT == 8; later records use uint32_t. Magic identifies a format, not authenticity. This starter only constructs the header array, not a complete file. TinyDB checkpoint 3 on the Part 5 project page uses different magic bytes (TDB3), version 1 and a one-byte bounded count. A TDB1 reader cannot assume it shares this layout.

### A header tells a decoder how to read the following bytes

The course format uses an explicit eight-byte header before the rows.

The example header has magic TDB1 at offsets 0 through 3, version 1 at offset 4, row width 40 at offset 5, row count 2 at offset 6, and reserved zero at offset 7. Two forty-byte rows follow the eight-byte header, giving an eighty-eight-byte example file. A decoder validates the header before loading rows.

This is the course’s small TDB1 format with 8-bit bytes, not a raw C struct. Boxes are not proportional to field widths.

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
_Static_assert(CHAR_BIT == 8, "eight-bit format required");

int main(void) {
  unsigned char header[8] = {0x54, 0x44, 0x42, 0x31, 1, 40, 2, 0};
  printf("version=%u record_bytes=%u rows=%u reserved=%u\n", (unsigned)header[4],
         (unsigned)header[5], (unsigned)header[6], (unsigned)header[7]);
  return 0;
}
```

**Predict before running:** How long would a complete file with two declared records be?

Output:

```text
version=1 record_bytes=40 rows=2 reserved=0
```

The array advertises two records. Console prints version 1, width 40, rows 2 and reserved 0. A valid complete file would have 88 bytes; the array has only eight. The reader must check magic, version, width, reserved byte, count, all declared records and clean end of file.

**Watch for:** An application must not treat an unknown version as if it were the current format.

**Check:** What should an unsupported version cause?

1. Explicit rejection or a defined migration path
2. An unchecked raw-struct read

<details><summary>Answer</summary>

Explicit rejection or a defined migration path. Different layouts need deliberate compatibility handling.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/persistence/1). Change header[6] from 2 to 3. Predict the fields, run and calculate the required complete file length: 128 bytes. The array is still eight bytes; the 128-byte total is a coincidence, not pager integration.

**Extend the example:** Use the later loader to reject a wrong magic, version, record width, reserved byte and count. The loader must not publish the replacement table until all checks succeed.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/persistence-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=persistence-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## 25.3 Reading and writing fixed-size pages

A database page is a fixed-size block addressed by number. It is not an OS virtual-memory page or CPU cache line. This separate page-file model is not the flat row format.

Page size is 128 bytes; pages counts contiguous initialized pages. write_page overwrites an existing ID or appends exactly id==pages; gaps reject. read_page accepts only id<pages. page_offset checks whether the multiplication fits size_t, then checks the full page extent in both size_t and long before converting to fseek’s offset. A successful append increments count only after a full write and successful fflush. Every read seeks then requires all bytes. The caller supplies an open binary update stream, a count matching contiguous initialized pages and valid buffers of 128 bytes. Actual I/O failure may partly change file bytes or read output; no crash-durability guarantee. The learner-owned checkpoint 3 uses a flat variable-length row file. It introduces no page allocation, so the page addressing model remains a separate prerequisite for later project work.

### main.c

```c
#include "pager.h"
#include <stdio.h>
#include <string.h>

int main(void) {
  FILE *f=tmpfile();
  if (!f) return 1;
  Pager p={f,0};
  unsigned char page[PAGE_BYTES]={0},copy[PAGE_BYTES];
  page[7]=42;
  if (!write_page(&p,0,page) || !read_page(&p,0,copy)) { fclose(f); return 1; }
  unsigned marker=copy[7];
  bool missing=!read_page(&p,1,copy);
  printf("pages=%zu byte7=%u missing=%d\n",p.pages,marker,missing);
  return fclose(f)!=0;
}
```

### pager.h

```c
#ifndef PAGER_H
#define PAGER_H
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
enum { PAGE_BYTES = 128 };
typedef struct { FILE *file; size_t pages; } Pager;
bool page_offset(size_t id, long *out);
bool write_page(Pager *p, size_t id, const unsigned char *data);
bool read_page(Pager *p, size_t id, unsigned char *out);
#endif
```

### pager.c

```c
#include "pager.h"
#include <limits.h>
#include <stdint.h>

bool page_offset(size_t id, long *out) {
  if (id > SIZE_MAX / PAGE_BYTES) return false;
  size_t start=id * PAGE_BYTES;
  if (start > SIZE_MAX - PAGE_BYTES ||
      (uintmax_t)start > (uintmax_t)LONG_MAX - PAGE_BYTES) return false;
  *out=(long)start;
  return true;
}
bool write_page(Pager *p, size_t id, const unsigned char *data) {
  long offset;
  if (id>p->pages || !page_offset(id,&offset)) return false;
  if (fseek(p->file,offset,SEEK_SET)!=0 ||
      fwrite(data,1,PAGE_BYTES,p->file)!=PAGE_BYTES || fflush(p->file)!=0) return false;
  if (id==p->pages) ++p->pages;
  return true;
}
bool read_page(Pager *p, size_t id, unsigned char *out) {
  long offset;
  if (id>=p->pages || !page_offset(id,&offset)) return false;
  return fseek(p->file,offset,SEEK_SET)==0 &&
         fread(out,1,PAGE_BYTES,p->file)==PAGE_BYTES;
}
```

**Predict before running:** Which page ID is missing after appending page zero?

Output:

```text
pages=1 byte7=42 missing=1
```

tmpfile opens an empty binary update stream. Write page 0 with marker 42 at byte 7, then read it. The attempt to read page 1 is rejected before I/O. The marker is captured and the rejection evaluated in separate statements before printing.

**Watch for:** An unchecked page_id×page_size can overflow before fseek receives the offset.

**Check:** Under this pager’s contiguous-page policy, which page ID may be appended?

1. Exactly the current page count
2. Any arbitrary unbounded page ID

<details><summary>Answer</summary>

Exactly the current page count. This pager rejects gaps and tracks contiguous initialized pages.

</details>

**Try:** Edit the example in Browser Linux.  Open native/examples/persistence-3/main.c in Browser Linux’s source editor. Change page[7]=42 to page[7]=17. Choose Run edited source in Linux and predict pages=1 byte7=17 missing=1.

**Extend the example:** Restore the starter. Append page 1 with marker 99, read both pages and verify markers at file offsets 7 and 135. Overwrite page 0 and verify count stays two. Test gap write and missing read; compare all bytes and count on pre-I/O rejection using the pager contract fixture.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- [Read fflush(3)](../../manuals/fflush.3.txt) (included) — Read the stream-buffer contract; it does not promise storage-device durability.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/persistence-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=persistence-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 25.4 Building a pager abstraction

A pager concentrates address arithmetic and stream operations in one interface, with explicit ownership and failure behavior.

Pager borrows a FILE pointer and counts initialized pages. The caller opens and closes the stream. write_page rejects gaps before seeking, and a failed seek, short write or failed flush leaves logical count unchanged. The bytes may nevertheless be partially changed on I/O failure; treat such a file as potentially inconsistent. Read failures after I/O can partly change the destination. Pre-I/O bounds failures do not touch it. Both lessons use the same pager implementation; there is no transaction or crash-durable guarantee. The checkpoint 3 save/load module owns its opened streams and checks each operation, including close. The C library may buffer output, and the OS can buffer file data. Successful write and close do not establish physical durability; save failure can leave partial file bytes.

### main.c

```c
#include "pager.h"
#include <stdio.h>

int main(void) {
  FILE *f=tmpfile();
  if (!f) return 1;
  Pager p={f,0};
  unsigned char page[PAGE_BYTES]={0},copy[PAGE_BYTES];
  page[0]=9;
  bool gap=!write_page(&p,2,page);
  size_t after_gap=p.pages;
  bool valid=write_page(&p,0,page) && read_page(&p,0,copy);
  printf("gap_rejected=%d after_gap=%zu valid=%d pages=%zu marker=%u\n",
         gap,after_gap,valid,p.pages,valid?(unsigned)copy[0]:0);
  return fclose(f)!=0 || !valid;
}
```

### pager.h

```c
#ifndef PAGER_H
#define PAGER_H
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
enum { PAGE_BYTES = 128 };
typedef struct { FILE *file; size_t pages; } Pager;
bool page_offset(size_t id, long *out);
bool write_page(Pager *p, size_t id, const unsigned char *data);
bool read_page(Pager *p, size_t id, unsigned char *out);
#endif
```

### pager.c

```c
#include "pager.h"
#include <limits.h>
#include <stdint.h>

bool page_offset(size_t id, long *out) {
  if (id > SIZE_MAX / PAGE_BYTES) return false;
  size_t start=id * PAGE_BYTES;
  if (start > SIZE_MAX - PAGE_BYTES ||
      (uintmax_t)start > (uintmax_t)LONG_MAX - PAGE_BYTES) return false;
  *out=(long)start;
  return true;
}
bool write_page(Pager *p, size_t id, const unsigned char *data) {
  long offset;
  if (id>p->pages || !page_offset(id,&offset)) return false;
  if (fseek(p->file,offset,SEEK_SET)!=0 ||
      fwrite(data,1,PAGE_BYTES,p->file)!=PAGE_BYTES || fflush(p->file)!=0) return false;
  if (id==p->pages) ++p->pages;
  return true;
}
bool read_page(Pager *p, size_t id, unsigned char *out) {
  long offset;
  if (id>=p->pages || !page_offset(id,&offset)) return false;
  return fseek(p->file,offset,SEEK_SET)==0 &&
         fread(out,1,PAGE_BYTES,p->file)==PAGE_BYTES;
}
```

**Predict before running:** Why is page 0 still the next valid append after the rejected write?

Output:

```text
gap_rejected=1 after_gap=0 valid=1 pages=1 marker=9
```

Writing page 2 with pages=0 is a gap and leaves count zero. Writing page 0 then appends successfully; reading it returns marker 9. The stream still belongs to main, which checks fclose.

**Watch for:** A boolean page write is not a transaction commit; naming it commit would imply guarantees it lacks.

**Check:** Who closes the FILE stream borrowed by Pager?

1. Every read_page call
2. The caller that owns it

<details><summary>Answer</summary>

The caller that owns it. The pager borrows the FILE rather than taking ownership.

</details>

**Try:** Edit the example in Browser Linux.  Open native/examples/persistence-4/main.c in Browser Linux. Change page[0]=9 to page[0]=17 and Run edited source in Linux. Predict gap_rejected=1 after_gap=0 valid=1 pages=1 marker=17.

**Extend the example:** Restore. Test existing-page overwrite, a gap and a deliberately shortened file in the independent pager contract. Compare the logical count, all initialized bytes and pre-I/O rejected read output. Do not assert that an actual partial I/O failure preserves bytes.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/persistence-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=persistence-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 25.5 Browser-backed files, import, and export

The inline runner creates temporary program files for each run. To keep a file between commands, use the separate browser-backed command workspace or export a copy.

Also editable and runnable inline in the browser course. Inline files are temporary. Transfer the source to the command workspace and run the program there to retain files between commands. Download a separate copy before clearing browser data.

The no-argument mode writes people.tdb, closes it, reopens for reading and validates into a new table. The import mode takes two command-line arguments: import and a filename. It only reads that file. Opening with wb truncates an existing file; choose the demonstration filename only if it is safe to replace. The 88-byte two-row file has an eight-byte header and two 40-byte records. Inline files reset each run; workspace files are separately saved in browser storage and Download creates a separate copy. Browser Linux guest files and native files are separate. KEEP_FILES=1 controls native example cleanup, not physical durability. main is near the top of this single-file example so the whole program can transfer to command workspace; previously studied helpers follow it. The capstone checkpoint runs in the prepared Browser Linux project directory using its own C17 modules and scratch fixtures. Read the capstone instructions for work archive export and per-module backup before migrating an older guest. The bundled command workspace program is a separate implementation.

### main.c

```c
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
#include <stdio.h>
enum { TABLE_CAP = 8 };
typedef struct { Row rows[TABLE_CAP]; size_t count; } Table;
typedef enum { OK, DUPLICATE, FULL, INVALID } Status;
typedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,
               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;
Status insert_row(Table *t, Row row);
bool same_rows(const Table *a, const Table *b);
void display(const Table *t);
bool save(FILE *f, const Table *table);
LoadStatus load(FILE *f, Table *out);
const char *load_name(LoadStatus status);
#include <string.h>

int main(int argc, char **argv) {
  Table source={.count=0},copy={.count=0};
  if (insert_row(&source,(Row){1,"Ada",90})!=OK ||
      insert_row(&source,(Row){2,"Grace",80})!=OK) return 1;
  if (argc==3 && strcmp(argv[1],"import")==0) {
    FILE *in=fopen(argv[2],"rb");
    if (!in) return 1;
    LoadStatus status=load(in,&copy);
    if (fclose(in)!=0) { puts("close failed"); return 1; }
    if (status!=LOAD_OK) { puts(load_name(status)); return 1; }
    display(&copy);
    return 0;
  }
  if (argc!=1) return 1;
  FILE *out=fopen("people.tdb","wb");
  if (!out) return 1;
  bool written=save(out,&source);
  if (fclose(out)!=0) { puts("close failed"); return 1; }
  if (!written) { puts("save failed"); return 1; }
  FILE *in=fopen("people.tdb","rb");
  if (!in) return 1;
  LoadStatus status=load(in,&copy);
  if (fclose(in)!=0) { puts("close failed"); return 1; }
  if (status!=LOAD_OK) { puts(load_name(status)); return 1; }
  bool equal=same_rows(&source,&copy);
  printf("exported=1 imported=1 rows=%zu equal=%d\n",copy.count,equal);
  return !equal;
}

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
#include <inttypes.h>
#include <string.h>

Status insert_row(Table *t, Row row) {
  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;
  for (size_t i=0; i<t->count; ++i)
    if (t->rows[i].id == row.id) return DUPLICATE;
  if (t->count == TABLE_CAP) return FULL;
  t->rows[t->count++] = row;
  return OK;
}
bool same_rows(const Table *a, const Table *b) {
  if (a->count != b->count) return false;
  for (size_t i=0; i<a->count; ++i)
    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||
        strcmp(a->rows[i].name,b->rows[i].name)) return false;
  return true;
}
void display(const Table *t) {
  for (size_t i=0; i<t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id,t->rows[i].name,t->rows[i].score);
}
bool save(FILE *f, const Table *table) {
  if (table->count > TABLE_CAP) return false;
  unsigned char bytes[TABLE_CAP][ROW_BYTES];
  for (size_t i=0; i<table->count; ++i) {
    if (!encode_row(bytes[i],&table->rows[i])) return false;
    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;
  }
  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};
  header[6]=(unsigned char)table->count;
  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;
  for (size_t i=0; i<table->count; ++i)
    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;
  return fflush(f)==0;
}
LoadStatus load(FILE *f, Table *out) {
  unsigned char header[HEADER_BYTES];
  if (fread(header,1,sizeof header,f)!=sizeof header)
    return ferror(f)?IO_ERROR:SHORT_HEADER;
  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||
      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)
    return BAD_HEADER;
  Table table={.count=0};
  for (size_t i=0; i<header[6]; ++i) {
    unsigned char bytes[ROW_BYTES];
    Row row;
    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;
    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;
    Status status=insert_row(&table,row);
    if (status==DUPLICATE) return DUPLICATE_ROW;
    if (status!=OK) return BAD_ROW;
  }
  if (fgetc(f)!=EOF) return TRAILING;
  if (ferror(f)) return IO_ERROR;
  *out=table;
  return LOAD_OK;
}
const char *load_name(LoadStatus status) {
  const char *names[]={"ok","short header","bad header","short row","bad row","duplicate row","trailing byte","I/O error"};
  return names[status];
}
```

**Predict before running:** Will the row count or equality status reveal the changed score?

Output:

```text
exported=1 imported=1 rows=2 equal=1
```

The no-argument program checks successful saves, loads and closes and compares every logical source/copy row field; its status output does not expose the changed score itself. With arguments import people.tdb it instead displays validated rows. No crash-safe replacement, transaction or physical durability is implemented.

**Watch for:** A round trip should compare complete logical row values and independently specified bytes. Opening a file with wb can destroy its old contents; even a successful write and close are not a crash-safe transaction.

**Check:** Does compiling in a browser automatically persist program files?

1. No
2. Yes

<details><summary>Answer</summary>

No. Inline files reset for each run. Command workspace has separate browser-backed files; Download saves a separate copy outside that workspace.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/persistence/5). Change the Ada score from 90 to 95 in main and Run code. The status remains exported=1 imported=1 rows=2 equal=1. Choose Editor tools → Open in command workspace and verify the transferred source contains 95. Check that people.tdb is safe to replace (it is a demonstration filename; rename any important file first). Run the prepared cc command, then ./program, then ./program import people.tdb. Expect 1 | Ada | 95 and 2 | Grace | 80. Select people.tdb in Files and choose Download to save a separate copy.

**Extend the example:** Restore the starter and import the provided original two-row fixture, not an edited export. Compare its 88 bytes against the independent codec layout. Try an invalid fixture and observe a rejection. Do not overwrite important workspace data.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/persistence-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=persistence-5 KEEP_FILES=1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 25.6 Testing truncated and corrupt input

Validate the complete structure and row values in a temporary table before replacing the live table. A rejected load preserves its logical fields.

load reads exactly eight header bytes and checks magic, version, width, maximum count and reserved byte. It reads each declared 40-byte record, checks fields and inserts into a temporary Table, rejecting duplicate IDs. Any trailing byte or stream error rejects. Only clean EOF publishes the new table. Status distinguishes short header, bad header, short row, bad row, duplicate, trailing and I/O errors. The file cursor and stream flags may change even when logical state is preserved. Name suffix bytes after NUL are accepted; payload encoding is not validated as Unicode. Valid-looking changes in scores may still be valid files, not detected corruption; checksums/authenticity require separate policies. Implement the same complete-validation approach in your own TDB3 decoder. Check exact read lengths, field limits, duplicate IDs, trailing bytes, EOF versus stream error and fclose before assigning the temporary initialized table. Check named fields in a prepopulated destination after every rejection.

### main.c

```c
#include "storage.h"
#include <inttypes.h>

int main(void) {
  FILE *f=tmpfile();
  if (!f) return 1;
  unsigned char bad[]={0x54,0x44,0x42,0x31,1,40,1,0,7};
  if (fwrite(bad,1,sizeof bad,f)!=sizeof bad || fseek(f,0,SEEK_SET)!=0) {
    fclose(f); return 1;
  }
  Table live={.count=0};
  if (insert_row(&live,(Row){9,"Keep",1})!=OK) { fclose(f); return 1; }
  Table before=live;
  LoadStatus status=load(f,&live);
  printf("rejected=%d reason=%s retained=%d count=%zu\n",
         status!=LOAD_OK,load_name(status),same_rows(&before,&live),live.count);
  display(&live);
  return fclose(f)!=0;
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

### storage.h

```c
#ifndef STORAGE_H
#define STORAGE_H
#include "codec.h"
#include <stdio.h>
enum { TABLE_CAP = 8 };
typedef struct { Row rows[TABLE_CAP]; size_t count; } Table;
typedef enum { OK, DUPLICATE, FULL, INVALID } Status;
typedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,
               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;
Status insert_row(Table *t, Row row);
bool same_rows(const Table *a, const Table *b);
void display(const Table *t);
bool save(FILE *f, const Table *table);
LoadStatus load(FILE *f, Table *out);
const char *load_name(LoadStatus status);
#endif
```

### storage.c

```c
#include "storage.h"
#include <inttypes.h>
#include <string.h>

Status insert_row(Table *t, Row row) {
  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;
  for (size_t i=0; i<t->count; ++i)
    if (t->rows[i].id == row.id) return DUPLICATE;
  if (t->count == TABLE_CAP) return FULL;
  t->rows[t->count++] = row;
  return OK;
}
bool same_rows(const Table *a, const Table *b) {
  if (a->count != b->count) return false;
  for (size_t i=0; i<a->count; ++i)
    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||
        strcmp(a->rows[i].name,b->rows[i].name)) return false;
  return true;
}
void display(const Table *t) {
  for (size_t i=0; i<t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id,t->rows[i].name,t->rows[i].score);
}
bool save(FILE *f, const Table *table) {
  if (table->count > TABLE_CAP) return false;
  unsigned char bytes[TABLE_CAP][ROW_BYTES];
  for (size_t i=0; i<table->count; ++i) {
    if (!encode_row(bytes[i],&table->rows[i])) return false;
    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;
  }
  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};
  header[6]=(unsigned char)table->count;
  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;
  for (size_t i=0; i<table->count; ++i)
    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;
  return fflush(f)==0;
}
LoadStatus load(FILE *f, Table *out) {
  unsigned char header[HEADER_BYTES];
  if (fread(header,1,sizeof header,f)!=sizeof header)
    return ferror(f)?IO_ERROR:SHORT_HEADER;
  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||
      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)
    return BAD_HEADER;
  Table table={.count=0};
  for (size_t i=0; i<header[6]; ++i) {
    unsigned char bytes[ROW_BYTES];
    Row row;
    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;
    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;
    Status status=insert_row(&table,row);
    if (status==DUPLICATE) return DUPLICATE_ROW;
    if (status!=OK) return BAD_ROW;
  }
  if (fgetc(f)!=EOF) return TRAILING;
  if (ferror(f)) return IO_ERROR;
  *out=table;
  return LOAD_OK;
}
const char *load_name(LoadStatus status) {
  const char *names[]={"ok","short header","bad header","short row","bad row","duplicate row","trailing byte","I/O error"};
  return names[status];
}
```

**Predict before running:** Does the short file publish any new logical rows?

Output:

```text
rejected=1 reason=short row retained=1 count=1
9 | Keep | 1
```

A valid-looking header declares one row, but the fixture contains only one of the 40 payload bytes. load rejects with short row. The caller initially held ID 9, Keep, score 1; compare every logical field with before and print the retained table, not only its name.

### Reject a partial file before replacing the live table

What happens to the existing Keep row when the load fails?

Before loading, the live table contains one row: ID 9, name Keep, score 1. The supplied file declares one forty-byte row but contains only one payload byte, 7. The loader reads into temporary candidate storage, detects the truncated row, and rejects the load. It never assigns the candidate to the live table, which still contains the same Keep row with count 1.

This illustrates failure-atomic replacement in memory. It does not establish crash durability or validate every possible malformed file.

**Watch for:** Assigning decoded rows directly into the live table before validating the entire file makes rejection destructive.

**Check:** When may load replace the caller’s live table?

1. Immediately after reading the magic bytes
2. Only after complete validation succeeds

<details><summary>Answer</summary>

Only after complete validation succeeds. Later records or trailing input may still invalidate the file.

</details>

**Try:** Edit the example in Browser Linux.  Open native/examples/persistence-6/main.c in Browser Linux and run the short fixture. Predict the named reason and retained logical row. Then run the independent contract fixture covering short header, wrong version/reserved/count, duplicate ID, unterminated name, trailing data and all truncation lengths.

**Extend the example:** Use the independent complete fixture as a positive control and compare the status of each rejected load and all original logical fields. The pager tests are separate; this loader reads sequential flat records. No promise of atomic disk writes follows from a safe load.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/persistence-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=persistence-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Validate flat-file persistence and test the separate pager contract.

1. Open Browser Linux below and run make check-examples PART=5. Inspect native/chapters/persistence/contract.c in the source editor; its independent bytes encode a complete two-row file. Look for PASS storage contract; 88 truncations and PASS pager contract.
2. Test every truncated prefix, wrong header fields, invalid record values, duplicate IDs, trailing bytes, empty and maximum-capacity valid files. Compare all logical fields in the live table on each rejection.
3. Run the independent native/chapters/persistence/pager-contract.c fixture in the same test command. Check two pages at offsets 0 and 128, overwrite and gap rejection, and a short read. Do not confuse these page files with the flat TDB1 record format.
4. Open your TinyDB project from Part 5. After checkpoints 1 and 2 pass, predict and inspect the TDB3 fixture, implement persistence.c and run make project PROJECT=tinydb-persistence. Export and verify your three learner modules and whole-work archive before stopping or moving to a newer guest.

### Check your work

- Compare the written bytes to the independent 88-byte fixture, not merely round-trip values; state the accepted name-suffix policy.
- Compare logical rows, not struct padding. Save failures may leave partially changed disk bytes; no durability guarantee.
- For the learner-owned TDB3 format, match the independent bytes and verify the destination remains logically unchanged on failed load. Distinguish a stream failure from invalid encoded content, and accepted close from physical durability.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=5
```

Chapter workspace command: `make chapter CHAPTER=persistence`.

Generated from dist/part5.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/persistence
