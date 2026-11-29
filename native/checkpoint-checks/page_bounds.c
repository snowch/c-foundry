#include "../examples/maintenance-3/page.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static void rejects(const char *name,Page damaged,size_t slot){
    Page before=damaged;
    const unsigned char sentinel[]="Keep",*data=sentinel;
    size_t length=77;
    if(page_valid(&damaged)||page_read(&damaged,slot,&data,&length)||
       data!=sentinel||length!=77||page_compact(&damaged)||
       !page_same(&damaged,&before)){
        fprintf(stderr,"FAIL page metadata: %s\n",name);exit(EXIT_FAILURE);
    }
    printf("PASS metadata %s: read/compaction rejected, preserved\n",name);
}
int main(void){
    Page page;page_init(&page);size_t a,b,n;
    const unsigned char *data;
    if(!page_insert(&page,(const unsigned char*)"Ada",3,&a)||
       !page_insert(&page,(const unsigned char*)"Ken",3,&b)||
       page.offset[a]+page.length[a]!=PSIZE||
       !page_read(&page,a,&data,&n)||n!=3||memcmp(data,"Ada",3))return 1;
    Page bad=page;bad.offset[a]=PSIZE+1;rejects("offset beyond page",bad,a);
    bad=page;bad.length[a]=PSIZE+1;rejects("length beyond page",bad,a);
    bad=page;bad.offset[b]=page.free_end-1;rejects("live range below free end",bad,b);
    bad=page;bad.count=MAX_SLOTS+1;rejects("count exceeds slots",bad,a);
    bad=page;bad.free_end=PSIZE+1;rejects("free end beyond page",bad,a);
    if(!page_delete(&page,a)||!page_compact(&page))return 1;
    const unsigned char sentinel[]="Keep";data=sentinel;n=77;
    if(page_read(&page,a,&data,&n)||data!=sentinel||n!=77||
       !page_read(&page,b,&data,&n)||n!=3||memcmp(data,"Ken",3))return 1;
    puts("PASS exact end, deleted slot and compacted retained bytes");
    return 0;
}
