#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>

/* A mask represents at most eight lanes. Bits beyond live do not select rows. */
static bool count_live(uint32_t mask, unsigned live, unsigned *out) {
    if (live > 8) return false;
    unsigned count = 0;
    for (unsigned i = 0; i < live; ++i)
        count += (mask >> i) & 1u;
    *out = count;
    return true;
}
int main(void) {
    const uint32_t mask = 0xa5;
    unsigned count = 99;
    if (!count_live(mask,8,&count)) return 1;
    printf("8 live: %u\n",count);
    if (!count_live(mask,5,&count)) return 1;
    printf("5 live: %u\n",count);
    if (!count_live(mask,0,&count)) return 1;
    printf("0 live: %u\n",count);
    if (count_live(mask,9,&count)) return 1;
    printf("invalid width preserves count: %u\n",count);
    return 0;
}
