#include <stdio.h>
static int twice_int(int x){return x*2;}
static double twice_double(double x){return x*2.0;}
#define TWICE(x) _Generic((x),int:twice_int,double:twice_double)(x)
#define SPELL(x) #x
#define JOIN(a,b) a##b
int main(void){
    int i=3;
    int result=TWICE(i++);
    int JOIN(row,2)=7;
    printf("generic=%d i=%d double=%.1f\n",result,i,TWICE(1.25));
    printf("token=%s value=%d\n",SPELL(row2),row2);
    return 0;
}
