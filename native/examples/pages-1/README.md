# Page IDs, headers, and record offsets

Complete Linux example, ready to edit and run in the browser terminal.

## 26.1 Page IDs, headers, and record offsets

A page ID selects a page; a slot identifies a record within that page. This example models one Page, so no page-ID lookup occurs.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

Page contains a 64-byte payload array, eight offset/length pairs, count and free_end outside the payload. A serialized page would also need encoded metadata. The slot directory records a payload location; allocation moves from the high end. validate_page checks directory count, free_end, each offset before subtracting, length and live-range nonoverlap before any indexing by callers. page_read returns a borrowed pointer and length for a live slot only. Insert expects n readable source bytes and output pointers distinct from the page; the caller checks status before using them. In checkpoint 4, page IDs index a bounded array of encoded pages and slots index their validated directories. A locator belongs to this packed snapshot; a lookup copies a logical row and reports page ID times 64 plus the payload start.

### main.c

```c
#include "page.h"
#include <stdio.h>
#include <string.h>

int main(void) {
  Page p; page_init(&p);
  size_t slot,n;
  const unsigned char *data;
  const unsigned char name[]="Ada";
  if (!page_insert(&p,name,sizeof name-1,&slot) || !page_read(&p,slot,&data,&n)) return 1;
  printf("slot=%zu offset=%zu length=%zu text=%.*s\n",
         slot,p.offset[slot],n,(int)n,(const char *)data);
  return 0;
}
```

### page.h

```c
#ifndef PAGE_H
#define PAGE_H
#include <stdbool.h>
#include <stddef.h>
enum { PSIZE = 64, MAX_SLOTS = 8 };
typedef struct {
  unsigned char bytes[PSIZE];
  size_t offset[MAX_SLOTS], length[MAX_SLOTS], count, free_end;
} Page;
void page_init(Page *p);
bool validate_page(const Page *p);
bool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot);
bool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length);
bool page_delete(Page *p, size_t slot);
bool compact(Page *p);
size_t live_bytes(const Page *p);
#endif
```

### page.c

```c
#include "page.h"
#include <string.h>

void page_init(Page *p) {
  *p = (Page){.free_end=PSIZE};
}
bool validate_page(const Page *p) {
  if (p->count>MAX_SLOTS || p->free_end>PSIZE) return false;
  for (size_t i=0; i<p->count; ++i) {
    size_t off=p->offset[i],len=p->length[i];
    if (off>PSIZE || len>PSIZE-off) return false;
    if (!len) continue;
    if (off<p->free_end) return false;
    for (size_t j=0; j<i; ++j) {
      if (!p->length[j]) continue;
      // Earlier ranges already passed validation.
      if (off<p->offset[j]+p->length[j] && p->offset[j]<off+len) return false;
    }
  }
  return true;
}
bool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot) {
  if (!validate_page(p) || !n || p->count==MAX_SLOTS || n>p->free_end) return false;
  size_t i=p->count;
  p->free_end-=n;
  memmove(p->bytes+p->free_end,data,n);
  p->offset[i]=p->free_end;
  p->length[i]=n;
  ++p->count;
  *slot=i;
  return true;
}
bool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length) {
  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;
  *data=p->bytes+p->offset[slot];
  *length=p->length[slot];
  return true;
}
bool page_delete(Page *p, size_t slot) {
  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;
  p->length[slot]=0;
  return true;
}
bool compact(Page *p) {
  if (!validate_page(p)) return false;
  Page next;
  page_init(&next);
  next.count=p->count;
  for (size_t i=0; i<p->count; ++i) if (p->length[i]) {
    if (p->length[i]>next.free_end) return false;
    next.free_end-=p->length[i];
    next.offset[i]=next.free_end;
    next.length[i]=p->length[i];
    memcpy(next.bytes+next.free_end,p->bytes+p->offset[i],p->length[i]);
  }
  *p=next;
  return true;
}
/* Caller supplies an already validated page. */
size_t live_bytes(const Page *p) {
  size_t n=0;
  for (size_t i=0; i<p->count; ++i) n+=p->length[i];
  return n;
}
```

**Predict before running:** What is the first occupied offset after storing a three-byte payload?

Output:

```text
slot=0 offset=61 length=3 text=Ada
```

Empty free_end starts at 64. Three bytes of Ada occupy [61,64), so offset=61 and slot=0. %.*s limits the print to n bytes without requiring a stored terminator, though an embedded zero would still stop it early. This is not a general binary dump.

**Payload and directory for the original insert**

| Range or entry | Meaning |
| --- | --- |
| [0,61) | Contiguous free area |
| [61,64) | Ada, 3 live bytes |
| slot 0 | offset 61, length 3 |

**Watch for:** The external metadata arrays in this model are not free space in a real 64-byte serialized page.

**Check:** Which bound avoids an unchecked offset+length addition?

1. length ≤ page_size - offset after validating offset
2. offset + length may wrap safely

<details><summary>Answer</summary>

length ≤ page_size - offset after validating offset. Subtraction is safe only after offset is known to be within the page.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/pages/1). Change name[] from "Ada" to "Grace"; sizeof name-1 updates the byte length. Predict and run: slot=0 offset=59 length=5 text=Grace. Explain why the page-relative offset, not the slot number, changes.

**Extend the example:** Restore the starter and test an empty name, an exactly 64-byte payload and a too-long payload in the independent contract. Rejected insertion must preserve the page and slot output; never read an uninitialized slot after rejection.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)

Native source: `native/examples/pages-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=pages-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

