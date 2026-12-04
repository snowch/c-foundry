#include "sample.h"
#include <stdio.h>
#include <stdint.h>
int main(void){
    Sample *s=NULL;
    if(!sample_create(2,&s))return 1;
    if(!sample_set(s,1,9)) {sample_free(s);return 2;}
    unsigned char a=99,b=99;
    if(!sample_get(s,0,&a)||!sample_get(s,1,&b)){sample_free(s);return 3;}
    int invalid=sample_get(s,2,&b);
    Sample *old=s;
    int overflow=sample_create(SIZE_MAX,&s);
    printf("values=%u,%u invalid=%d overflow=%d retained=%d\n",
           (unsigned)a,(unsigned)b,invalid,overflow,s==old);
    sample_free(s);
    return 0;
}
