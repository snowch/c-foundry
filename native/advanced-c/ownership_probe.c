/* Independent caller and allocator adapter for sample.c only. */
#include "sample.h"
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

static void *live[2];
static unsigned attempts,allocations,releases,bad_release;
static int fail_allocation;

/* sample.c is compiled with calloc/free renamed to these two interfaces.
   This translation unit itself uses the real allocation functions. */
void *probe_calloc(size_t count,size_t size){
    ++attempts;
    if(fail_allocation)return NULL;
    for(size_t i=0;i<2;++i){
        if(!live[i]){
            void *p=calloc(count,size);
            if(p){live[i]=p;++allocations;}
            return p;
        }
    }
    return NULL;
}

void probe_free(void *p){
    if(!p)return;
    for(size_t i=0;i<2;++i){
        if(live[i]==p){
            live[i]=NULL;
            ++releases;
            free(p);
            return;
        }
    }
    ++bad_release;
}

int main(void){
    Sample *owner=NULL,*empty=NULL;
    unsigned char a=99,b=99,sentinel=77;
    int failure=1;
    if(!sample_create(2,&owner))return failure;
    if(!sample_set(owner,0,7)||!sample_set(owner,1,8))goto cleanup;
    Sample *old=owner;
    fail_allocation=1;
    int failed_existing=sample_create(1,&owner);
    int failed_empty=sample_create(1,&empty);
    if(failed_existing!=0||failed_empty!=0||owner!=old||empty!=NULL||
       !sample_get(owner,0,&a)||!sample_get(owner,1,&b)||a!=7||b!=8||
       attempts!=3||allocations!=1||releases!=0)goto cleanup;
    fail_allocation=0;
    if(!sample_create(0,&empty))goto cleanup;
    if(sample_set(empty,0,88)!=0||sample_get(empty,0,&sentinel)!=0||
       sentinel!=77||sample_create(SIZE_MAX,&owner)!=0||owner!=old||
       sample_create(1,NULL)!=0||attempts!=4||allocations!=2)goto cleanup;
    failure=0;
cleanup:
    if(empty)sample_free(empty);
    if(owner)sample_free(owner);
    if(failure||attempts!=4||allocations!=2||releases!=2||bad_release||
       live[0]||live[1])return 1;
    printf("attempts=%u allocations=%u releases=%u live=0\n",
           attempts,allocations,releases);
    return 0;
}
