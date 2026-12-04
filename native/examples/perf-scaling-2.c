#include <stdio.h>
#include <stddef.h>
#include <stdbool.h>
static bool run(size_t n,size_t p) {
    if(n>23 || p==0 || p>8)return false;
    size_t q=n/p,r=n%p,visits=0;
    unsigned sum=0;
    for(size_t i=0;i<p;++i){
        size_t b=i*q+(i<r?i:r), e=b+q+(i<r);
        unsigned local=0;
        for(size_t k=b;k<e;++k)local+=(unsigned)(k+1);
        visits+=e-b;sum+=local;
        printf("worker=%zu range=%zu..%zu visits=%zu sum=%u\n",i,b,e,e-b,local);
    }
    printf("total visits=%zu sum=%u\n",visits,sum);
    return true;
}
int main(void){
    if(!run(23,4))return 1;
    printf("zero workers rejected=%d\n",!run(23,0));
    return 0;
}
