# Testing truncated and corrupt input

Complete Linux example, ready to edit and run in the browser terminal.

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

