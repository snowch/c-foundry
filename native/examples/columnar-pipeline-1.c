#include <stdio.h>
unsigned threshold(const int *scores, size_t lanes, int bound) {
    unsigned mask=0;
    for(size_t j=0;j<lanes;++j)
        if(scores[j]>=bound) mask|=1u<<j;
    return mask;
}
int main(void) {
    const int scores[]={90,20,90,0,100,80,79,85,80};
    const int lo=80, hi=90;
    for(size_t base=0;base<9;base+=4) {
        size_t lanes=9-base<4?9-base:4;
        unsigned lower=threshold(scores+base,lanes,lo);
        unsigned above=hi<100?threshold(scores+base,lanes,hi+1):0;
        printf("%u & ~%u = %u\n",lower,above,lower & ~above);
    }
}
