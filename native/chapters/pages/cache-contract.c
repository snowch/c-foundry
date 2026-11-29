/* Append after pages-5 helpers, replacing main. Independent MRU list oracle. */
#include <assert.h>
#include <string.h>

int main(void) {
  size_t cases=0;
  for(unsigned sequence=0;sequence<256;++sequence) for(unsigned mask=0;mask<16;++mask) {
    Cache c;cache_init(&c);
    int backing[PAGES],resident_value[PAGES];
    bool dirty[PAGES]={false};
    for(unsigned id=0;id<PAGES;++id) backing[id]=(int)id*10;
    unsigned order[2]={0};size_t count=0,reads=0,writes=0;
    unsigned input=sequence;
    for(unsigned step=0;step<4;++step) {
      unsigned id=input%4;input/=4;
      size_t found=count;
      for(size_t i=0;i<count;++i) if(order[i]==id) found=i;
      if(found==count) {
        if(count==2) {
          unsigned victim=order[1];
          if(dirty[victim]) {backing[victim]=resident_value[victim];dirty[victim]=false;++writes;}
        } else ++count;
        ++reads;resident_value[id]=backing[id];
        found=count-1;
      }
      for(size_t i=found;i>0;--i) order[i]=order[i-1];
      order[0]=id;
      Frame *frame=fetch(&c,id);assert(frame&&frame->value==resident_value[id]);
      if(mask&(1u<<step)) {
        resident_value[id]=(int)(100+step);dirty[id]=true;
        assert(cache_write(&c,id,resident_value[id]));
      }
      assert(c.reads==reads&&c.writes==writes);
      assert(!memcmp(c.backing,backing,sizeof backing));
      for(unsigned j=0;j<PAGES;++j) {
        bool hit=false;for(size_t k=0;k<count;++k) if(order[k]==j)hit=true;
        assert(cached(&c,j)==hit);
      }
      assert(c.frames[c.recent].id==order[0]);
    }
    ++cases;
  }
  Cache c;cache_init(&c);
  assert(fetch(&c,1)&&fetch(&c,2)&&cache_write(&c,2,77)&&fetch(&c,1)&&fetch(&c,3));
  assert(c.writes==1&&c.backing[2]==77&&fetch(&c,2)->value==77);
  assert(!fetch(&c,PAGES));
  c.reads=SIZE_MAX;assert(!fetch(&c,7)&&c.reads==SIZE_MAX);
  assert(cases==4096);
  puts("cache contract passed; sequences=4096");
  return 0;
}
