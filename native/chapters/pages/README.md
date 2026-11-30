# Chapter 26: Organizing pages

Part 6: Make the database faster and more reliable. Teaching baseline: C17.

Store variable-length records in a bounded byte area, find them through a slot directory, reclaim contiguous payload space, and model database buffer-cache requests. This Page has 64 payload bytes plus separate metadata; it is not the earlier 128-byte page-file encoding, an OS page or a CPU cache line. Integrating these models would require a specified serialization and storage protocol. Apply these ideas to your own TinyDB checkpoint 4: a separate bounded packed snapshot that uses 64 total bytes per page, including the directory.

## Outcomes

- Validate offsets before accessing page bytes.
- Manage slotted-page insertion and deletion.
- Distinguish cache hits, dirty eviction, and durable storage.
- Pack loaded logical rows into your learner-owned pages and recover them through page/slot locators.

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

## 26.3 Slotted pages

A slot directory maps a slot number to the current offset and length; it can change when payload moves.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

Slot 0 holds Ada and slot 1 holds Ken. page_read resolves slot 1 and returns a borrowed pointer plus length. compact can relocate live payloads while retaining their directory indexes; the page validates all ranges before copying. Deleted slots are never reused in this model. A real multi-page locator includes the page ID; if slot reuse is introduced, a generation counter or lifetime policy is needed to stop an old locator naming a different record. A capstone append never moves an earlier record. The packed snapshot preserves insertion order and returns caller-owned copies. Repacking creates a new snapshot, so old locators must not be used as permanent row handles.

### main.c

```c
#include "page.h"
#include <stdio.h>
#include <string.h>

int main(void) {
  Page p; page_init(&p);
  size_t a,b,n;
  const unsigned char *data;
  const unsigned char first[]="Ada",second[]="Ken";
  if (!page_insert(&p,first,sizeof first-1,&a) ||
      !page_insert(&p,second,sizeof second-1,&b)) return 1;
  size_t before=p.offset[b];
  if (!page_read(&p,b,&data,&n)) return 1;
  printf("slot=%zu before=%zu offset=%zu text=%.*s\n",
         b,before,p.offset[b],(int)n,(const char *)data);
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

**Predict before running:** Which value should remain stable after deleting Ada and compacting?

Output:

```text
slot=1 before=58 offset=58 text=Ken
```

Ada occupies [61,64), Ken [58,61). Reading slot 1 returns Ken at offset 58. Deleting Ada and compacting can relocate Ken to [61,64) while slot 1 still resolves to the same three bytes.

### The same slot resolves to the relocated Ken payload

Original slot 1 remains slot 1 after deleting Ada and compacting.

In the original one-page fixture, slot 1 identifies Ken at offsets 58–60. With Ada deleted, compaction moves Ken to offsets 61–63 and updates slot 1. The stored offset changes, while the slot remains a locator. Re-resolve its borrowed pointer after compaction.

These offsets match the starter and its documented compaction edit. The model does not reuse deleted slots.

**Watch for:** A borrowed pointer into the Page array is not a stable logical locator across compaction. The object may remain at the same address while the bytes at that offset change. Resolve the slot again.

**Check:** Which should a long-lived locator retain?

1. A slot identity under a documented reuse policy
2. An unchecked payload address

<details><summary>Answer</summary>

A slot identity under a documented reuse policy. Relocation can change offsets even when the logical record survives.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/pages/3). Immediately after size_t before=p.offset[b]; insert if (!page_delete(&p,a) || !compact(&p)) return 1;. Then run. Expect slot=1 before=58 offset=61 text=Ken. The earlier offset remains recorded while the actual read resolves the new one.

**Extend the example:** Keep that changed run. Before return, add const unsigned char *kept=second; size_t kept_n=99; then bool rejected=!page_read(&p,a,&kept,&kept_n); then printf("deleted_rejected=%d preserved=%d\n",rejected,kept==second&&kept_n==99);. Expect both indicators 1. The native contract also checks this; restore afterward.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)

**Use the documentation (optional):** Which information must a reader have before it can safely interpret a page’s record offsets?

<details><summary>Compare your answer</summary>

It needs the page size, header/layout version, offset encoding, and validated record bounds. Compare the reference’s page and cell rules with the smaller course format.

</details>

Native source: `native/examples/pages-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=pages-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 26.4 Free space and deleted records

Logical deletion removes a record but its former bytes may remain allocated. Compaction reclaims contiguous payload space.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

page_delete sets a live length to zero without changing count or free_end. The unused allocated bytes cause fragmentation. compact validates metadata, builds a fresh page containing only live payloads from the high end and publishes it after copying; it preserves directory count and live slot indexes. It reclaims payload bytes, not slot indexes. It does not promise secure erasure. Logical access to a deleted slot rejects, and future slot reuse would require a generation or lifetime policy. The separate checkpoint 4 packer does not implement deletion or compaction. Here the mutable original example preserves live slots while moving bytes; those offsets are resolved again before access.

### main.c

```c
#include "page.h"
#include <stdio.h>
#include <string.h>

int main(void) {
  Page p; page_init(&p);
  size_t a,b,n;
  const unsigned char *data;
  const unsigned char first[]="Ada",second[]="Grace";
  if (!page_insert(&p,first,sizeof first-1,&a) ||
      !page_insert(&p,second,sizeof second-1,&b) || !page_delete(&p,a)) return 1;
  printf("before allocated=%zu live=%zu free=%zu\n",PSIZE-p.free_end,live_bytes(&p),p.free_end);
  if (!compact(&p) || !page_read(&p,b,&data,&n)) return 1;
  printf("live_bytes=%zu surviving_slot=%zu offset=%zu free=%zu text=%.*s slots=%zu\n",
         live_bytes(&p),b,p.offset[b],p.free_end,(int)n,(const char *)data,p.count);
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

**Predict before running:** How many allocated and live bytes remain immediately after deleting Ada?

Output:

```text
before allocated=8 live=5 free=56
live_bytes=5 surviving_slot=1 offset=59 free=59 text=Grace slots=2
```

Ada3 and Grace5 allocate [56,64). After deletion, five bytes remain live and three dead bytes stay allocated; free_end is still 56. Compaction copies Grace to [59,64) while slot 1 remains, and restores three contiguous free payload bytes.

**Actual original payload allocation and live state**

| Stage | Allocated bytes | Live bytes | Free prefix | Directory count |
| --- | --- | --- | --- | --- |
| After both inserts | 8 | 8 | [0,56) | 2 |
| After deleting Ada | 8 | 5 | [0,56) | 2 |
| After compaction | 5 | 5 | [0,59) | 2 |

**Watch for:** A deleted slot is not automatically reusable without considering stale locators.

**Check:** Does marking a slot deleted immediately increase contiguous free space?

1. No; free_end stays unchanged until compaction
2. Yes; every deleted byte becomes available immediately

<details><summary>Answer</summary>

No; free_end stays unchanged until compaction. Deletion only clears the logical length. Compaction reclaims the contiguous payload region.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/pages/4). Change second[] from "Grace" to "Ken". Predict and run: before allocated=6 live=3 free=58; afterward live_bytes=3 surviving_slot=1 offset=61 free=61 text=Ken slots=2. Explain why the directory count stays two.

**Extend the example:** Restore. Test all-deleted and directory-full pages in the independent fixture. Compaction of all-deleted records frees all payload bytes but does not recover directory entries. A later design could reuse slots with (page ID, slot, generation) locators, but this model does not.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)

Native source: `native/examples/pages-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=pages-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 26.5 A bounded page cache

A database buffer cache retains requested pages in memory. A hit reuses a resident frame; a miss may evict one. Dirty means modified relative to backing storage.

The bounded model has two frames, eight integer-valued backing pages (IDs 0–7) and the most recently used frame index. A hit updates recent without a modeled read. A miss picks an unused frame or the other frame (least recently used). A dirty victim writes its modified value to the separate backing array before replacement, incrementing modeled writes; the new frame loads the backing value and increments modeled reads. Bounds and counter saturation reject before I/O-like state changes. This is an in-memory accounting model, not file I/O, durability or real failure simulation. A real cache needs checked writeback and a pinning policy; a returned Frame pointer only describes that resident record until a later fetch may replace it. The capstone uses an owned in-memory page array without eviction or a backing file. This original deterministic cache model explains why a frame can be reused and why a borrowed pointer into such a frame cannot be a long-lived row handle.

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

enum { PAGES=8, FRAMES=2 };
typedef struct { unsigned id; int value; bool valid,dirty; } Frame;
typedef struct {
  Frame frames[FRAMES];
  int backing[PAGES];
  size_t recent,reads,writes;
} Cache;
void cache_init(Cache *c) {
  *c=(Cache){.recent=0};
  for (unsigned id=0;id<PAGES;++id) c->backing[id]=(int)id*10;
}
Frame *fetch(Cache *c,unsigned id) {
  if (id>=PAGES) return NULL;
  for (size_t i=0;i<FRAMES;++i) if (c->frames[i].valid && c->frames[i].id==id) {
    c->recent=i; return &c->frames[i];
  }
  size_t victim=!c->frames[0].valid?0:!c->frames[1].valid?1:1-c->recent;
  Frame *f=&c->frames[victim];
  if (c->reads==SIZE_MAX || (f->valid && f->dirty && c->writes==SIZE_MAX)) return NULL;
  if (f->valid && f->dirty) {
    c->backing[f->id]=f->value;
    ++c->writes;
  }
  *f=(Frame){id,c->backing[id],true,false};
  ++c->reads;c->recent=victim;
  return f;
}
bool cache_write(Cache *c,unsigned id,int value) {
  Frame *f=fetch(c,id);
  if (!f) return false;
  f->value=value;f->dirty=true;
  return true;
}
bool cached(const Cache *c,unsigned id) {
  for (size_t i=0;i<FRAMES;++i) if (c->frames[i].valid&&c->frames[i].id==id) return true;
  return false;
}

int main(void) {
  Cache c; cache_init(&c);
  if (!fetch(&c,1)) return 1;
  if (!fetch(&c,2)) return 1;
  if (!fetch(&c,1)) return 1;
  if (!fetch(&c,3)) return 1;
  printf("modeled_reads=%zu modeled_writes=%zu cached1=%d\n",c.reads,c.writes,cached(&c,1));
  return 0;
}
```

**Predict before running:** Which page is least recently used after the third request, and is it dirty?

Output:

```text
modeled_reads=3 modeled_writes=0 cached1=1
```

Requests 1,2 fill two frames; request 1 hits and makes page 2 least recently used. Request 3 misses and evicts clean page 2. Three backing-array loads and no writeback occur; page 1 remains resident.

**Original two-frame cache sequence; backing counts are modeled**

| Request | Outcome | Frame 0 | Frame 1 | Most recent | Reads/writes |
| --- | --- | --- | --- | --- | --- |
| 1 | Miss | 1 clean | unused | 1 | 1/0 |
| 2 | Miss | 1 clean | 2 clean | 2 | 2/0 |
| 1 | Hit | 1 clean | 2 clean | 1 | 2/0 |
| 3 | Miss, evict 2 | 1 clean | 3 clean | 3 | 3/0 |

**Watch for:** This bounded trace does not address counter wraparound or pinned-frame exhaustion; those need production policies.

**Check:** Can a dirty frame be discarded before successful write-back?

1. No
2. Yes

<details><summary>Answer</summary>

No. Doing so loses the only modified page contents.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/pages/5). Change only the final fetch(&c,3) to fetch(&c,2). Predict and run: modeled_reads=2 modeled_writes=0 cached1=1. Explain why the repeated request needs no modeled read.

**Extend the example:** Restore. Immediately after the checked fetch(&c,2), add if (!cache_write(&c,2,77)) return 1;. Keep the next request 1 and final request 3. Expect modeled_reads=3 modeled_writes=1 cached1=1. Before return, add Frame *reload=fetch(&c,2); if (!reload) return 1; then printf("reloaded=%d\n",reload->value);. Expect reloaded=77. The modified value survived modeled eviction/reload in the separate array, not physical storage.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)

Native source: `native/examples/pages-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=pages-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## Build it yourself

Locate, validate and manage records inside slotted storage pages.

1. Run the current in-memory inspector and compare its half-open ranges, live/allocated totals and actual hex bytes.
2. Choose Open Browser Linux below and run make check-examples PART=6. Inspect native/chapters/pages/contract.c in the source editor; it verifies independent payload, directory, boundary, rejection and compaction cases. To use the same page fixture inline, replace main.c with its contents while leaving page.h/page.c intact, Run code and expect page contract passed; operations=4096, then Reset. The native test command also prints PASS cache contract; sequences=4096 for the independent cache request/dirty-write fixture native/chapters/pages/cache-contract.c.
3. Describe a possible explicit encoded page layout, including directory overhead; this model does not yet write it to disk. Explain the difference between slot stability and borrowed pointers.
4. Open the continuing TinyDB project from Part 6. Use the independent page fixture to predict space and locators. Implement pager.c after the three prior checks and run make project PROJECT=tinydb-pager. Export all four edited modules and the whole-work archive before stopping or migrating.

### Check your work

- Confirm full logical state and output arguments on rejected operations; validate bounds and overlap before inspection.
- Confirm live payload bytes, stable slot IDs and reclaimed space after compaction. Empty/deleted and full-directory cases are distinct.
- Explain why the exact-fit page uses 59 payload and five directory bytes, why the second-page locator has offset 121, and how every failed pack/read/unpack preserves its destination. Keep the existing TDB3 disk format separate.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=6
```

Chapter workspace command: `make chapter CHAPTER=pages`.

Generated from dist/part6.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/pages
