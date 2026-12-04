#include <stdio.h>
#include <stdint.h>
#include <inttypes.h>
#include <stddef.h>
int main(void){
    const uint32_t a[]={1,2,3,4};
    uint32_t low[4],high[4];
    size_t low_ops=0,high_ops=0,bytes=0;
    for(size_t i=0;i<4;++i){
        uint32_t x=a[i];
        low[i]=x*2+1;
        high[i]=(x*2+1)*3+2;
        low_ops+=2;high_ops+=4;
        bytes+=8;
    }
    uint32_t ls=0,hs=0;
    for(size_t i=0;i<4;++i){ls+=low[i];hs+=high[i];}
    printf("low sum=%" PRIu32 " ops=%zu model bytes=%zu\n",ls,low_ops,bytes);
    printf("high sum=%" PRIu32 " ops=%zu model bytes=%zu\n",hs,high_ops,bytes);
    return 0;
}
