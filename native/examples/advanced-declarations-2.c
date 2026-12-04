#include <stdio.h>
#include <stddef.h>
static int sum(const int *p,size_t n){
    int total=0;
    for(size_t i=0;i<n;++i)total+=p[i];
    return total;
}
int main(void){
    int a[]={2,4,6};
    const int *p=a;
    int *const q=&a[1];
    printf("before=%d first=%d\n",sum(p,3),*p);
    *q=8;
    ++p;
    printf("after=%d suffix=%d q=%d\n",sum(a,3),sum(p,2),*q);
    return 0;
}
