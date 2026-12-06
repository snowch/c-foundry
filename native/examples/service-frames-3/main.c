#include "../../projects/tinydb/service.h"
#include <stdio.h>
#include <string.h>
int main(void){
    DbServiceResponse response={.code=WIRE_SELECT_OK,.row={8,"Lin",10}},copy={0};
    DbServicePayload p={0};DbServiceFrame f={0};
    if(!db_response_encode(&response,&p)||!db_frame_encode(&p,&f)||!db_response_decode(&p,&copy))return 1;
    for(size_t i=0;i<f.length;++i)printf("%s%02x",i?" ":"",(unsigned)f.bytes[i]);
    printf("\nrow=%d,%s,%d\n",copy.row.id,copy.row.name,copy.row.score);
}
