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
