/* Only valid writable unsigned objects are passed to add_read. */
unsigned add_read(unsigned *p, unsigned q) {
    *p += q;
    return *p;
}

#ifndef LISTING_ONLY
#include <stdio.h>
int main(void) {
    unsigned value = 10;
    unsigned result = add_read(&value,7);
    printf("stored=%u returned=%u\n",value,result);
    return 0;
}
#endif
