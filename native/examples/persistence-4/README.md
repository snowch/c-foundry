# Building a pager abstraction

Complete Linux example, ready to edit and run in the browser terminal.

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

