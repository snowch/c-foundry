#include "pager.h"
#include <assert.h>
#include <stdint.h>
#include <string.h>

int main(void) {
  long offset=-7;
  assert(page_offset(0,&offset)&&offset==0);
  assert(page_offset(1,&offset)&&offset==128);
  assert(!page_offset(SIZE_MAX,&offset)&&offset==128);
  FILE *f=tmpfile();assert(f);
  Pager p={f,0};
  unsigned char first[PAGE_BYTES],second[PAGE_BYTES],copy[PAGE_BYTES];
  for(size_t i=0;i<PAGE_BYTES;++i){first[i]=(unsigned char)i;second[i]=(unsigned char)(255-i);}
  assert(!write_page(&p,2,first)&&p.pages==0);
  assert(write_page(&p,0,first)&&p.pages==1);
  assert(write_page(&p,1,second)&&p.pages==2);
  assert(read_page(&p,0,copy)&&!memcmp(copy,first,PAGE_BYTES));
  assert(read_page(&p,1,copy)&&!memcmp(copy,second,PAGE_BYTES));
  assert(!write_page(&p,3,first)&&p.pages==2);
  assert(!read_page(&p,2,copy)&&!memcmp(copy,second,PAGE_BYTES));
  assert(read_page(&p,0,copy)&&!memcmp(copy,first,PAGE_BYTES));
  assert(read_page(&p,1,copy)&&!memcmp(copy,second,PAGE_BYTES));
  first[7]=17;assert(write_page(&p,0,first)&&p.pages==2);
  assert(fseek(f,0,SEEK_SET)==0&&fread(copy,1,PAGE_BYTES,f)==PAGE_BYTES&&!memcmp(copy,first,PAGE_BYTES));
  assert(fread(copy,1,PAGE_BYTES,f)==PAGE_BYTES&&!memcmp(copy,second,PAGE_BYTES));
  assert(fgetc(f)==EOF&&!ferror(f)&&fclose(f)==0);
  // Simulate an external truncation: page metadata still advertises one page.
  // A short actual read may modify the destination prefix; only status/count are promised.
  f=tmpfile();assert(f);
  assert(fwrite(first,1,40,f)==40&&fflush(f)==0);
  p=(Pager){f,1};
  assert(!read_page(&p,0,copy)&&p.pages==1&&fclose(f)==0);
  puts("pager contract passed");
  return 0;
}
