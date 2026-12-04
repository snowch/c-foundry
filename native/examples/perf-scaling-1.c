#include <stdio.h>
#include <stdbool.h>
static bool speed(unsigned p, unsigned *num, unsigned *den) {
    if (p==0 || p>16) return false;
    *num=4*p;
    *den=p+3;
    return true;
}
int main(void) {
    const unsigned workers[]={1,2,4,8};
    unsigned num=0,den=0;
    for (unsigned i=0;i<4;++i) {
        if (!speed(workers[i],&num,&den)) return 1;
        printf("modeled p=%u speedup=%u/%u\n",workers[i],num,den);
    }
    bool ok=speed(0,&num,&den);
    printf("invalid=%d retained=%u/%u\n",ok,num,den);
    return 0;
}
