#include "page.h"
#include <string.h>
void page_init(Page *p){memset(p,0,sizeof *p);p->free_end=PSIZE;}
bool page_valid(const Page *p){
    if(p->count>MAX_SLOTS||p->free_end>PSIZE)return false;
    for(size_t i=0;i<p->count;++i)if(p->length[i]){
        if(p->offset[i]<p->free_end||p->offset[i]>PSIZE||p->length[i]>PSIZE-p->offset[i])return false;
        for(size_t j=0;j<i;++j)if(p->length[j]&&
            p->offset[i]<p->offset[j]+p->length[j]&&p->offset[j]<p->offset[i]+p->length[i])return false;
    }
    return true;
}
bool page_insert(Page *p,const unsigned char *data,size_t n,size_t *slot){
    if(!page_valid(p)||!n||p->count==MAX_SLOTS||n>p->free_end)return false;
    size_t i=p->count;
    p->free_end-=n;memcpy(p->bytes+p->free_end,data,n);
    p->offset[i]=p->free_end;p->length[i]=n;++p->count;*slot=i;return true;
}
bool page_delete(Page *p,size_t slot){
    if(!page_valid(p)||slot>=p->count||!p->length[slot])return false;
    p->length[slot]=0;return true;
}
bool page_compact(Page *p){
    if(!page_valid(p))return false;
    Page next;page_init(&next);next.count=p->count;
    for(size_t i=0;i<p->count;++i)if(p->length[i]){
        next.free_end-=p->length[i];next.offset[i]=next.free_end;next.length[i]=p->length[i];
        memcpy(next.bytes+next.free_end,p->bytes+p->offset[i],p->length[i]);
    }
    *p=next;return true;
}
bool page_same(const Page *a,const Page *b){
    if(a->count!=b->count||a->free_end!=b->free_end||memcmp(a->bytes,b->bytes,PSIZE))return false;
    for(size_t i=0;i<MAX_SLOTS;++i)if(a->offset[i]!=b->offset[i]||a->length[i]!=b->length[i])return false;
    return true;
}
bool page_read(const Page *p,size_t slot,const unsigned char **data,size_t *length){
    if(!page_valid(p)||slot>=p->count||!p->length[slot])return false;
    *data=p->bytes+p->offset[slot];*length=p->length[slot];return true;
}
