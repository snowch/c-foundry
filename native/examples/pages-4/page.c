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
