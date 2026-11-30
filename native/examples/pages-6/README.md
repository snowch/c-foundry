# Inspecting a validated in-memory page

Complete Linux example, ready to edit and run in the browser terminal.

## 26.6 Inspecting a validated in-memory page

An inspector explains which byte ranges belong to logical records without trusting invalid metadata. This example displays an in-memory Page, not a serialized file.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

validate_page checks count, free_end, offset before subtraction, length, live ranges above free_end and pairwise live overlap before the inspector indexes or adds offsets. It rejects invalid metadata rather than rendering it. The inspector prints half-open slot ranges and actual allocated bytes in hex, plus allocated/live totals. A deleted interval has zero live length; old allocated bytes can remain. An on-disk inspector would also need an explicitly encoded page layout and decoder; this example does not claim one. Verify actual bytes in the checkpoint 4 independent caller: the two records of lengths 37 and 22 fit with five directory bytes. Decode only after validating count, offsets, lengths and overlap. A database page grouping is distinct from an OS page or CPU cache line.

### main.c

```c
#include "page.h"
#include <stdio.h>
#include <string.h>

bool inspect(const Page *p) {
  if (!validate_page(p)) { puts("invalid page"); return false; }
  for (size_t i=0;i<p->count;++i)
    printf("slot%zu %s [%zu,%zu)\n",i,p->length[i]?"live":"deleted",
           p->offset[i],p->offset[i]+p->length[i]);
  printf("free=[0,%zu) allocated=%zu live=%zu\n",p->free_end,PSIZE-p->free_end,live_bytes(p));
  printf("allocated bytes:");
  for (size_t i=p->free_end;i<PSIZE;++i) printf(" %02x",(unsigned)p->bytes[i]);
  puts("");
  return true;
}

int main(void) {
  Page p; page_init(&p);
  size_t a,b;
  const unsigned char first[]="Ada",second[]="Ken";
  if (!page_insert(&p,first,sizeof first-1,&a) ||
      !page_insert(&p,second,sizeof second-1,&b) || !page_delete(&p,a)) return 1;
  return !inspect(&p);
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

**Predict before running:** Will deleting slot 0 erase the allocated bytes or only remove its live length?

Output:

```text
slot0 deleted [61,61)
slot1 live [58,61)
free=[0,58) allocated=6 live=3
allocated bytes: 4b 65 6e 41 64 61
```

Ada and Ken are adjacent in the payload. Deletion leaves slot 0 logically dead, but the allocated hex bytes still include 41 64 61 for Ada. Ken occupies [58,61), with 4b 65 6e. The two totals distinguish logical live bytes from allocated space.

**Watch for:** An inspector can contain the same out-of-bounds bugs as a loader if it follows offsets before validating them.

**Check:** Should diagnostic tools validate imported offsets?

1. No, because they only display data
2. Yes

<details><summary>Answer</summary>

Yes. Displaying bytes still requires safe, bounded reads.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/pages/6). Remove only the deletion check: delete the text || !page_delete(&p,a) from the last checked expression. Predict both slot ranges, live=6, and unchanged allocated hex bytes. Adjacent half-open intervals share endpoint 61 without overlap.

**Extend the example:** Restore, then use the independent contract to check validator rejection of out-of-range offsets/lengths, overlapping live slots and count beyond capacity. Do not read invalid ranges; validate before rendering. Structural validation is not an integrity checksum.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)

Native source: `native/examples/pages-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=pages-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

