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
