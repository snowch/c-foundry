# Exportable database files and a browser demonstration

Complete Linux example, ready to edit and run in the browser terminal.

## 30.7 Exportable database files and a browser demonstration

Package source, reproducible build/check instructions, supported behavior, format specification and an independently verifiable export. Export all eight edited learner modules and verify the assembled journey in a separate restored current-version workspace.

This fixture uses the bounded flat TDB1 codec and a temporary stream: it independently specifies both rows and all 88 file bytes, checks exact bytes and EOF, reloads the table and verifies all logical fields after close. It is not a named export or assembled database. The named export from persistence-5 and the separately bundled TinyDB CLI have distinct contracts; do not claim general SQL, disk B+ trees, WAL or concurrency from these fixtures. The release checklist names the precise artifact, independent validator and environment/feature limits.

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
  Table source={.count=0},copy={.count=0};
  if(insert_row(&source,(Row){1,"Ada",90})!=OK||insert_row(&source,(Row){2,"Grace",80})!=OK)return 1;
  const Table expected={.rows={{1,"Ada",90},{2,"Grace",80}},.count=2};
  const unsigned char expected_bytes[88]={
    [0]=0x54,[1]=0x44,[2]=0x42,[3]=0x31,[4]=1,[5]=40,[6]=2,
    [8]=1,[12]=0x41,[13]=0x64,[14]=0x61,[44]=90,
    [48]=2,[52]=0x47,[53]=0x72,[54]=0x61,[55]=0x63,[56]=0x65,[84]=80
  };
  FILE *f=tmpfile();
  if(!f)return 1;
  unsigned char got[sizeof expected_bytes];
  bool ok=save(f,&source)&&fseek(f,0,SEEK_SET)==0&&
    fread(got,1,sizeof got,f)==sizeof got&&fgetc(f)==EOF&&!ferror(f)&&
    !memcmp(got,expected_bytes,sizeof got)&&fseek(f,0,SEEK_SET)==0&&load(f,&copy)==LOAD_OK;
  bool closed=fclose(f)==0;
  if(!ok||!closed||!same_rows(&copy,&expected)||!same_rows(&source,&expected))return 1;
  printf("release fixture rows=%zu bytes=%zu equal=1 exact=1\n",copy.count,sizeof expected_bytes);
  return 0;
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

**Predict before running:** What independent evidence is needed beyond a successful round-trip count?

Output:

```text
release fixture rows=2 bytes=88 equal=1 exact=1
```

Ada90 and Grace80 occupy two 40-byte records after the eight-byte header. The exact independent byte array and logical Row expectations are checked separately from the encoder/decoder. The pass line reports 88 verified bytes, two rows and equality. The temporary stream is closed, so this fixture does not retain a named file.

**Watch for:** A browser demonstration must disclose whether its database state survives reload; inline lesson files reset for each run. The command workspace saves its own files in this browser; Browser Linux requires an exported backup before closing.

**Check:** What belongs with an exportable database release?

1. Format documentation, validation tests, and execution limits
2. Only a screenshot of successful output

<details><summary>Answer</summary>

Format documentation, validation tests, and execution limits. A recipient needs to reproduce and safely interpret the artifact.

</details>

**Try:** Edit the example in Browser Linux.  Open native/examples/ship-7/main.c in Browser Linux. Predict the three-row file length 128 and fields for ID3 Ken70. Immediately after the two checked source inserts, add if(insert_row(&source,(Row){3,"Ken",70})!=OK)return 1;, update the independent expected table with {3,"Ken",70} and count=3, and use expected_bytes[128], header [6]=3, and new independent byte entries [88]=3,[92]=0x4b,[93]=0x65,[94]=0x6e,[124]=70. Run edited source in Linux. Expect release fixture rows=3 bytes=128 equal=1 exact=1.

**Extend the example:** Restore. In a fresh workspace follow native/chapters/ship/RELEASE-CHECKLIST.md: run make example EXAMPLE=persistence-5 KEEP_FILES=1 only when people.tdb is safe to replace, verify .build/files/persistence-5/people.tdb with python3 tools/check_release_fixture.py and download/retain a separate copy. Record actual revision, compiler/flags, commands and unsupported/untested conditions.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/ship-7/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-7 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

