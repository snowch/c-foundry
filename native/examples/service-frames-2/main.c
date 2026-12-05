#include "../../projects/tinydb/service.h"
#include <stdio.h>
#include <string.h>
int main(void){
    const unsigned char bytes[]={0,1,'X',0,1,'Y',0,129};
    DbFrameDecoder d={0};DbServicePayload p={0};size_t consumed=0,offset=0;
    for(size_t i=0;i<2;++i){
        if(db_frame_feed(&d,bytes+offset,sizeof bytes-offset,&consumed,&p)!=FRAME_READY)return 1;
        offset+=consumed;printf("frame%zu consumed=%zu value=%c\n",i+1,consumed,p.bytes[0]);
    }
    DbFrameStatus last=db_frame_feed(&d,bytes+offset,sizeof bytes-offset,&consumed,&p);
    printf("invalid=%d consumed=%zu preserved=%c\n",last==FRAME_INVALID,consumed,p.bytes[0]);
}
