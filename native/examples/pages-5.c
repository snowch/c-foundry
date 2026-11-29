#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

enum { PAGES=8, FRAMES=2 };
typedef struct { unsigned id; int value; bool valid,dirty; } Frame;
typedef struct {
  Frame frames[FRAMES];
  int backing[PAGES];
  size_t recent,reads,writes;
} Cache;
void cache_init(Cache *c) {
  *c=(Cache){.recent=0};
  for (unsigned id=0;id<PAGES;++id) c->backing[id]=(int)id*10;
}
Frame *fetch(Cache *c,unsigned id) {
  if (id>=PAGES) return NULL;
  for (size_t i=0;i<FRAMES;++i) if (c->frames[i].valid && c->frames[i].id==id) {
    c->recent=i; return &c->frames[i];
  }
  size_t victim=!c->frames[0].valid?0:!c->frames[1].valid?1:1-c->recent;
  Frame *f=&c->frames[victim];
  if (c->reads==SIZE_MAX || (f->valid && f->dirty && c->writes==SIZE_MAX)) return NULL;
  if (f->valid && f->dirty) {
    c->backing[f->id]=f->value;
    ++c->writes;
  }
  *f=(Frame){id,c->backing[id],true,false};
  ++c->reads;c->recent=victim;
  return f;
}
bool cache_write(Cache *c,unsigned id,int value) {
  Frame *f=fetch(c,id);
  if (!f) return false;
  f->value=value;f->dirty=true;
  return true;
}
bool cached(const Cache *c,unsigned id) {
  for (size_t i=0;i<FRAMES;++i) if (c->frames[i].valid&&c->frames[i].id==id) return true;
  return false;
}

int main(void) {
  Cache c; cache_init(&c);
  if (!fetch(&c,1)) return 1;
  if (!fetch(&c,2)) return 1;
  if (!fetch(&c,1)) return 1;
  if (!fetch(&c,3)) return 1;
  printf("modeled_reads=%zu modeled_writes=%zu cached1=%d\n",c.reads,c.writes,cached(&c,1));
  return 0;
}
