#include "page.h"
#include <stdio.h>
#include <string.h>

int main(void) {
  Page p; page_init(&p);
  size_t slot,n;
  const unsigned char *data;
  const unsigned char name[]="Ada";
  if (!page_insert(&p,name,sizeof name-1,&slot) || !page_read(&p,slot,&data,&n)) return 1;
  printf("slot=%zu offset=%zu length=%zu text=%.*s\n",
         slot,p.offset[slot],n,(int)n,(const char *)data);
  return 0;
}
