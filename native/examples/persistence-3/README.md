# Reading and writing fixed-size pages

Complete Linux example, ready to edit and run in the browser terminal.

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

