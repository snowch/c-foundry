#include <stdio.h>
#include <stdbool.h>
static bool roof(unsigned ops,unsigned bytes,double *intensity,double *bound) {
    if(!bytes)return false;
    double i=(double)ops/bytes;
    double memory=4*i;
    *intensity=i;
    *bound=memory<8?memory:8;
    return true;
}
int main(void){
    double i=0,b=0;
    bool ok=roof(16,64,&i,&b);
    printf("synthetic low=%d intensity=%.2f bound=%.2f\n",ok,i,b);
    ok=roof(128,64,&i,&b);
    printf("synthetic high=%d intensity=%.2f bound=%.2f\n",ok,i,b);
    ok=roof(16,0,&i,&b);
    printf("zero bytes=%d retained=%.2f/%.2f\n",ok,i,b);
    return 0;
}
