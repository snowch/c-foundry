#include "../../projects/tinydb/service.h"
#include <stdio.h>
#include <string.h>
int main(void){
    const unsigned char wire[]="\0\x22""SELECT * FROM people WHERE id = 8;";
    const size_t cut=1;
    DbFrameDecoder d={0};DbServicePayload p={0};size_t used=0;
    DbFrameStatus first=db_frame_feed(&d,wire,cut,&used,&p);
    printf("first_more=%d first_used=%zu published=%zu\n",first==FRAME_MORE,used,p.length);
    DbFrameStatus second=db_frame_feed(&d,wire+cut,sizeof wire-1-cut,&used,&p);
    printf("ready=%d next_used=%zu payload=%zu eof=%d\n",second==FRAME_READY,used,p.length,db_frame_eof(&d)==FRAME_EOF);
}
