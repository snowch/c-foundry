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
