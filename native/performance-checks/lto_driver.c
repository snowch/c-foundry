#include <stdio.h>
unsigned add_read(unsigned *, unsigned);
unsigned sum4(const unsigned *);
int main(void) {
    unsigned p=10, a[]={1,2,3,4};
    unsigned after=add_read(&p,7);
    printf("after=%u stored=%u sum=%u\n",after,p,sum4(a));
    return 0;
}
