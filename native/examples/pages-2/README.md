# Fixed-length and variable-length records

Complete Linux example, ready to edit and run in the browser terminal.

## 26.2 Fixed-length and variable-length records

A fixed-width record reserves the same payload width each time. Variable length requires offsets and lengths.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

This model stores raw bytes from the end of a 64-byte array toward the beginning. Each insertion reserves one directory entry and n contiguous bytes. Zero length is not supported because zero marks deletion. A full directory, insufficient free area or invalid metadata rejects before change. Length counts bytes, not Unicode characters. PSIZE-free_end measures allocated payload, not the directory or complete page memory. After deletions the allocated bytes may exceed live bytes. Unlike this example, the capstone page includes its count and two bytes per slot in the 64-byte budget. An ID, score and name length need six fixed payload bytes before the name. Check capacity including directory growth before writing.

### main.c

```c
#include "page.h"
#include <stdio.h>
#include <string.h>

int main(void) {
  Page p; page_init(&p);
  size_t a,b;
  const unsigned char first[]="A",second[]="Grace";
  if (!page_insert(&p,first,sizeof first-1,&a) ||
      !page_insert(&p,second,sizeof second-1,&b)) return 1;
  printf("lengths=%zu,%zu used=%zu free_end=%zu\n",
         p.length[a],p.length[b],PSIZE-p.free_end,p.free_end);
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

**Predict before running:** How many payload bytes are used by the two original names?

Output:

```text
lengths=1,5 used=6 free_end=58
```

A occupies [63,64); Grace occupies [58,63). The payload uses six allocated bytes and leaves 58 contiguous free bytes. Two hypothetical fixed-width five-byte fields would reserve ten payload bytes; this comparison excludes separate metadata and does not claim total serialized storage savings.

**Payload-only comparison (metadata excluded for both)**

| Representation | First payload allocation | Second allocation | Total |
| --- | --- | --- | --- |
| Fixed width of 5 bytes | 5 | 5 | 10 |
| Variable width | 1 | 5 | 6 |

**Watch for:** A byte length is not a guarantee that an arbitrary string is valid UTF-8 or terminated.

**Check:** Why store a length with each variable payload?

1. All byte arrays have hidden terminators
2. Its size cannot be inferred from a fixed row width

<details><summary>Answer</summary>

Its size cannot be inferred from a fixed row width. The reader needs an explicit bounded region to interpret.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/pages/2). Change second[] from "Grace" to "Go" (derived length becomes two). Predict lengths=1,2 used=3 free_end=61, then run. Explain why the directory overhead is not included.

**Extend the example:** Restore the starter and run the contract fixture for zero length, full directory, exact fit and insufficient contiguous space. Compare every page field and the output slot after rejection.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- [Read free(3)](../../manuals/free.3.txt) (included) — Check valid pointer arguments and access after deallocation.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)

Native source: `native/examples/pages-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=pages-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

