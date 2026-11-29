#include "page.h"
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

static bool same(Page a,Page b) {
  return a.count==b.count&&a.free_end==b.free_end&&
         !memcmp(a.offset,b.offset,sizeof a.offset)&&
         !memcmp(a.length,b.length,sizeof a.length)&&
         !memcmp(a.bytes,b.bytes,sizeof a.bytes);
}
static void rejected_page(Page bad) {
  Page before=bad;
  size_t slot=77,n=91;
  const unsigned char fixed[]="x",*ptr=fixed;
  assert(!validate_page(&bad));
  assert(!page_insert(&bad,fixed,1,&slot)&&slot==77&&same(bad,before));
  assert(!page_read(&bad,0,&ptr,&n)&&ptr==fixed&&n==91);
  assert(!page_delete(&bad,0)&&same(bad,before));
  assert(!compact(&bad)&&same(bad,before));
}

int main(void) {
  Page p;page_init(&p);
  const unsigned char bytes[PSIZE]={0};
  size_t slot=99;
  Page before=p;
  assert(!page_insert(&p,bytes,0,&slot)&&slot==99&&same(p,before));
  assert(page_insert(&p,bytes,PSIZE,&slot)&&slot==0&&p.offset[0]==0&&p.free_end==0);
  before=p;slot=99;
  assert(!page_insert(&p,bytes,1,&slot)&&slot==99&&same(p,before));
  assert(page_delete(&p,0)&&compact(&p)&&p.free_end==PSIZE&&p.count==1);
  const unsigned char *ptr=bytes;size_t n=99;
  assert(!page_read(&p,0,&ptr,&n)&&ptr==bytes&&n==99);
  assert(!page_read(&p,8,&ptr,&n)&&ptr==bytes&&n==99);
  page_init(&p);
  for(size_t i=0;i<MAX_SLOTS;++i) assert(page_insert(&p,bytes,1,&slot)&&slot==i);
  before=p;slot=99;
  assert(!page_insert(&p,bytes,1,&slot)&&same(p,before)&&slot==99);
  for(size_t i=0;i<MAX_SLOTS;++i) assert(page_delete(&p,i));
  assert(compact(&p)&&p.free_end==PSIZE&&p.count==MAX_SLOTS&&live_bytes(&p)==0);
  before=p;assert(!page_insert(&p,bytes,1,&slot)&&same(p,before));

  page_init(&p);
  assert(page_insert(&p,(const unsigned char*)"Ada",3,&slot));
  assert(page_insert(&p,(const unsigned char*)"Ken",3,&slot));
  Page bad=p;bad.count=MAX_SLOTS+1;rejected_page(bad);
  bad=p;bad.free_end=PSIZE+1;rejected_page(bad);
  bad=p;bad.offset[0]=PSIZE+1;rejected_page(bad);
  bad=p;bad.length[0]=PSIZE;rejected_page(bad);
  bad=p;bad.offset[1]=p.offset[0];rejected_page(bad);
  bad=p;bad.offset[1]=p.free_end-1;rejected_page(bad);
  assert(page_delete(&p,0)&&compact(&p)&&p.offset[1]==61&&p.length[1]==3);
  assert(page_read(&p,1,&ptr,&n)&&n==3&&!memcmp(ptr,"Ken",3));

  uint32_t rng=1;
  size_t checks=0;
  for(size_t trial=0;trial<128;++trial) {
    page_init(&p);
    unsigned char expected[PSIZE]={0},records[MAX_SLOTS][PSIZE]={{0}};
    size_t len[MAX_SLOTS]={0},off[MAX_SLOTS]={0},count=0,free_end=PSIZE;
    for(size_t step=0;step<32;++step) {
      rng=rng*UINT32_C(1664525)+UINT32_C(1013904223);
      unsigned op=(unsigned)((rng>>16)%3);
      size_t target=(rng>>8)%MAX_SLOTS;
      if(op==0) {
        size_t size=(rng>>24)%12;
        unsigned char payload[12];
        for(size_t i=0;i<size;++i) payload[i]=(unsigned char)(step+i+1);
        bool accept=size>0&&count<MAX_SLOTS&&size<=free_end;
        slot=99;before=p;
        assert(page_insert(&p,payload,size,&slot)==accept);
        if(accept) {
          free_end-=size;off[count]=free_end;len[count]=size;
          memcpy(records[count],payload,size);memcpy(expected+free_end,payload,size);
          assert(slot==count++);
        } else assert(slot==99&&same(p,before));
      } else if(op==1) {
        bool accept=target<count&&len[target]>0;
        before=p;assert(page_delete(&p,target)==accept);
        if(accept) len[target]=0;else assert(same(p,before));
      } else {
        memset(expected,0,sizeof expected);free_end=PSIZE;
        for(size_t i=0;i<count;++i) if(len[i]){
          free_end-=len[i];off[i]=free_end;memcpy(expected+free_end,records[i],len[i]);
        }else off[i]=0;
        assert(compact(&p));
      }
      assert(validate_page(&p)&&p.count==count&&p.free_end==free_end);
      assert(!memcmp(p.bytes,expected,PSIZE));
      for(size_t i=0;i<count;++i) {
        assert(p.offset[i]==off[i]&&p.length[i]==len[i]);
        ptr=bytes;n=99;
        if(len[i]) assert(page_read(&p,i,&ptr,&n)&&n==len[i]&&!memcmp(ptr,records[i],n));
        else assert(!page_read(&p,i,&ptr,&n)&&ptr==bytes&&n==99);
      }
      ++checks;
    }
  }
  assert(checks==4096);
  puts("page contract passed; operations=4096");
  return 0;
}
