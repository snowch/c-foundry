# Free space and deleted records

Complete Linux example, ready to edit and run in the browser terminal.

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

