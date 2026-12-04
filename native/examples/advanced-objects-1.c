#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
struct Sample { size_t n; unsigned char data[]; };
static int make_sample(size_t n,struct Sample **out){
    if(n>SIZE_MAX-sizeof(struct Sample))return 0;
    struct Sample *p=malloc(sizeof *p+n);
    if(!p)return 0;
    p->n=n;
    *out=p;
    return 1;
}
int main(void){
    struct Sample *s=NULL;
    if(!make_sample(4,&s))return 1;
    memcpy(s->data,"abcd",4);
    memmove(s->data+1,s->data,3);
    printf("len=%zu bytes=%.*s\n",s->n,(int)s->n,(const char *)s->data);
    struct Sample *old=s;
    int ok=make_sample(SIZE_MAX,&s);
    printf("overflow=%d retained=%d\n",!ok,s==old);
    free(s);
    s=NULL;
    if(!make_sample(0,&s))return 2;
    printf("empty=%zu\n",s->n);
    free(s);
    return 0;
}
