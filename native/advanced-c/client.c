#include "sample.h"
#include <stdio.h>
#include <stdint.h>

int main(void){
    Sample *s=NULL,*empty=NULL;
    unsigned char initial_first=99,initial_last=99,a=99,b=99,sentinel=77;
    int result=1;
    if(!sample_create(2,&s))return result;
    if(!sample_get(s,0,&initial_first)||!sample_get(s,1,&initial_last)||
       initial_first!=0||initial_last!=0)goto cleanup;
    if(!sample_set(s,0,4)||!sample_set(s,1,9))goto cleanup;
    int invalid_set=sample_set(s,2,88);
    int invalid_get=sample_get(s,2,&sentinel);
    if(invalid_set!=0||invalid_get!=0||sentinel!=77||
       !sample_get(s,0,&a)||!sample_get(s,1,&b)||a!=4||b!=9){
        result=4;
        goto cleanup;
    }
    Sample *old=s;
    int overflow=sample_create(SIZE_MAX,&s);
    if(overflow!=0||s!=old)goto cleanup;
    if(!sample_create(0,&empty))goto cleanup;
    int empty_set=sample_set(empty,0,88);
    int empty_get=sample_get(empty,0,&sentinel);
    if(empty_set!=0||empty_get!=0||sentinel!=77)goto cleanup;
    printf("initial=%u,%u values=%u,%u invalid_set=%d invalid_get=%d retained=%d\n",
           (unsigned)initial_first,(unsigned)initial_last,(unsigned)a,(unsigned)b,
           invalid_set,invalid_get,sentinel==77);
    printf("overflow=%d owner=%d empty_set=%d empty_get=%d empty_retained=%d\n",
           overflow,s==old,empty_set,empty_get,sentinel==77);
    result=0;
cleanup:
    if(empty)sample_free(empty);
    if(s)sample_free(s);
    return result;
}
