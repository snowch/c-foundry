#include <stdio.h>
#include <stdint.h>
int main(void){
    unsigned char log[22]={0x54,0x44,0x4c,0x31,1,1,0,3,1,0};
    const uint32_t id=42;
    const unsigned score=71;
    for(unsigned i=0;i<4;++i)log[10+i]=(unsigned char)(id>>(8*i));
    log[14]=(unsigned char)score;log[15]=3;
    log[16]='E';log[17]='v';log[18]='e';log[19]=5;log[20]=1;log[21]=0;
    for(size_t i=0;i<sizeof log;++i)printf("%s%02x",i?" ":"",(unsigned)log[i]);
    printf("\nlength=%zu\n",sizeof log);
}
