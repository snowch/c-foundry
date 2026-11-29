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
