# File-format documentation and compatibility

Complete Linux example, ready to edit and run in the browser terminal.

## 30.6 File-format documentation and compatibility

A stable byte format has an explicit version contract independent of C struct declaration or compiler layout. The assembled app uses the explicit TDB3 and TDL1 contracts from its earlier modules; do not write raw struct bytes.

The current flat-file loader accepts version 1; a version2 header is unsupported. The fixture begins with a known nonempty live table, calls load and independently compares full logical fields after rejection. A version1 header with matching width/count/reserved and no rows is a valid empty file. A migration needs the correct old decoder, separate new output, verification and a specified publication protocol; this example implements no migration or atomic replacement.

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
#include <inttypes.h>
#include <string.h>

int main(void) {
  unsigned char header[8]={0x54,0x44,0x42,0x31,2,40,0,0};
  FILE *f=tmpfile();
  if(!f)return 1;
  if(fwrite(header,1,sizeof header,f)!=sizeof header||fseek(f,0,SEEK_SET)!=0){fclose(f);return 1;}
  Table live={.count=0};
  if(insert_row(&live,(Row){9,"Keep",1})!=OK){fclose(f);return 1;}
  Table before=live;
  LoadStatus status=load(f,&live);
  if(fclose(f)!=0)return 1;
  bool kept=same_rows(&live,&before);
  printf("version=%u rejected=%d status=%s retained=%d rows=%zu\n",
         (unsigned)header[4],status!=LOAD_OK,load_name(status),kept,live.count);
  if(header[4]==1)return !(status==LOAD_OK&&live.count==0);
  return !(status==BAD_HEADER&&kept);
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

**Predict before running:** What is the difference between the version2 and version1 interpretations of this otherwise identical eight-byte header?

Output:

```text
version=2 rejected=1 status=bad header retained=1 rows=1
```

Magic and width are valid; version2 is rejected before any table publication. ID9 Keep score1 remains intact. Version1 with count0 would instead be accepted and replace the live table with zero rows.

**Watch for:** Changing a format version without a decoder or explicit rejection policy leaves compatibility undefined.

**Check:** What should a migration write to first?

1. The only existing file in place without recovery
2. A separate verified new-format file

<details><summary>Answer</summary>

A separate verified new-format file. The old valid state should remain available if conversion fails.

</details>

**Try:** Edit the example in Browser Linux.  In native/examples/ship-6/main.c change header[4] (the fifth initializer) from 2 to 3 and run: rejection and retained sentinel stay true. Restore; change to 1 for a separate valid empty file and expect rejected=0 status=ok retained=0 rows=0.

**Extend the example:** Compare the independent persistence fixture’s wrong width, reserved, count and complete valid file checks. A real migration must preserve the original file until the new artifact is independently verified.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/ship-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

