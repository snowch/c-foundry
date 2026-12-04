#include <stdio.h>
#include <stdarg.h>
#include <stddef.h>
static double total_two(int count,...){
    va_list ap;
    va_start(ap,count);
    double sum=0;
    for(int i=0;i<count;++i)sum+=va_arg(ap,double);
    va_end(ap);
    return sum;
}
static int total(const double *a,size_t n,double *out){
    if(n!=2)return 0;
    *out=total_two(2,a[0],a[1]);
    return 1;
}
int main(void){
    double a[]={1.25,2.5},answer=99;
    int ok=total(a,2,&answer);
    printf("ok=%d total=%.2f\n",ok,answer);
    ok=total(a,1,&answer);
    printf("wrong count=%d retained=%.2f\n",ok,answer);
    float x=1.25f;
    printf("promoted float total=%.2f\n",total_two(2,x,2.5));
    return 0;
}
