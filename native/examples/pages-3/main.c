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
