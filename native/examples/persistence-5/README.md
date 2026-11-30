# Browser-backed files, import, and export

Complete Linux example, ready to edit and run in the browser terminal.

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

