# Memory and resource audits

Complete Linux example, ready to edit and run in the browser terminal.

## 30.5 Memory and resource audits

Identify which code owns each resource, who borrows it and how success/failure paths release it. Keep tentative outputs local until success and retain actual file and recovery status domains in the assembled application.

roundtrip obtains one temporary FILE from open; failure means no close is owed. Its save, seek and load operations borrow that stream and short-circuit on failure. After a successful open, close is attempted exactly once regardless of earlier status; only the successful complete sequence publishes the candidate table. Failed fclose may report delivery error, but the pointer is not retried. Embedded rows need no heap cleanup. The single-file main is near the top and established codec helpers follow it. Native injected failure tests verify cleanup attempts; successful close and equality are not physical durability.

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

typedef struct {
  FILE *(*open)(void);
  bool (*save)(FILE*,const Table*);
  bool (*seek)(FILE*);
  bool (*load)(FILE*,Table*);
  bool (*close)(FILE*);
} ResourceOps;
bool roundtrip(const Table *source,Table *out,const ResourceOps *ops);
extern const ResourceOps actual_ops;

int main(void) {
  Table source={.count=0},copy={.count=0};
  if(insert_row(&source,(Row){1,"Ada",90})!=OK)return 1;
  if(!roundtrip(&source,&copy,&actual_ops)||!same_rows(&source,&copy))return 1;
  printf("stream_closed=1 rows=%zu equal=1\n",copy.count);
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

static bool seek_start(FILE *f){return fseek(f,0,SEEK_SET)==0;}
static bool load_table(FILE *f,Table *out){return load(f,out)==LOAD_OK;}
static bool close_stream(FILE *f){return fclose(f)==0;}
const ResourceOps actual_ops={tmpfile,save,seek_start,load_table,close_stream};
bool roundtrip(const Table *source,Table *out,const ResourceOps *ops){
  FILE *f=ops->open();
  if(!f)return false;
  Table candidate={.count=0};
  bool ok=ops->save(f,source)&&ops->seek(f)&&ops->load(f,&candidate);
  bool closed=ops->close(f);
  if(!ok||!closed)return false;
  *out=candidate;return true;
}
```

**Predict before running:** How many close attempts are owed after a successful open even if the save fails?

Output:

```text
stream_closed=1 rows=1 equal=1
```

The checked insertion stores Ada. The sequence writes and seeks back on the same stream, then decodes, closes and compares all logical row fields. Only success prints stream_closed=1 rows=1 equal=1.

**Watch for:** A successful allocation or fopen introduces an obligation even when a later operation fails.

**Check:** Does an I/O error remove the caller’s close obligation?

1. No
2. Yes

<details><summary>Answer</summary>

No. Ownership remains until the resource is released.

</details>

**Try:** Edit the example in Browser Linux.  Open native/examples/ship-5/main.c in Browser Linux. Add if(insert_row(&source,(Row){2,"Grace",80})!=OK)return 1; immediately before roundtrip. Predict stream_closed=1 rows=2 equal=1, then Run edited source in Linux. The stream is still closed once.

**Extend the example:** Run make check-examples PART=6 in Browser Linux. Inspect native/chapters/ship/resource-contract.c in the source editor. The independent native fixture injects open/save/seek/load/close failures and checks exact close-attempt counts plus preserved caller output; expect PASS resource contract; failure stages=5. It does not destructively fail real storage.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory
- Course notes: instrumentation (included in the explanation above) — Read what each sanitizer observes and which runtime/toolchain it needs.

**Optional further reading (internet required):**

- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)
- [GCC manual: instrumentation](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html)

Native source: `native/examples/ship-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=ship-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

