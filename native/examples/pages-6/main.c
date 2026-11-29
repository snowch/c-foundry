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
