# Slotted pages

Complete Linux example, ready to edit and run in the browser terminal.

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

