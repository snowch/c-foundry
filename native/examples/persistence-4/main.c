#include "pager.h"
#include <stdio.h>

int main(void) {
  FILE *f=tmpfile();
  if (!f) return 1;
  Pager p={f,0};
  unsigned char page[PAGE_BYTES]={0},copy[PAGE_BYTES];
  page[0]=9;
  bool gap=!write_page(&p,2,page);
  size_t after_gap=p.pages;
  bool valid=write_page(&p,0,page) && read_page(&p,0,copy);
  printf("gap_rejected=%d after_gap=%zu valid=%d pages=%zu marker=%u\n",
         gap,after_gap,valid,p.pages,valid?(unsigned)copy[0]:0);
  return fclose(f)!=0 || !valid;
}
