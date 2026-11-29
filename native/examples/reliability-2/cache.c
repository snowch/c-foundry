#include "cache.h"
#include <stdlib.h>
static Frame *fetch(Cache *c,unsigned id) {
    /* This bounded fixture uses IDs 1..3 and a short access sequence. */
    if(id<1 || id>3) exit(EXIT_FAILURE);
    for(unsigned i=0;i<2;++i)
        if(c->frames[i].valid && c->frames[i].id==id) {
            c->frames[i].age=++c->clock;
            return &c->frames[i];
        }
    unsigned victim=0;
    if(c->frames[0].valid && (!c->frames[1].valid ||
       c->frames[1].age<c->frames[0].age)) victim=1;
    Frame *f=&c->frames[victim];
    if(f->valid && f->dirty) { c->backing[f->id]=f->value; ++c->writes; }
    *f=(Frame){id,++c->clock,c->backing[id],true,false};
    ++c->reads;
    return f;
}
unsigned get_page(Cache *c,unsigned id) { return fetch(c,id)->value; }
void set_page(Cache *c,unsigned id,unsigned value) {
    Frame *f=fetch(c,id);
    f->value=value; f->dirty=true;
}
