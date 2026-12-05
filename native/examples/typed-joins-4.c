#include <stdio.h>
int main(void) {
    const size_t left=4,right=5,pairs=6;
    const size_t heads=4,row_sort=10,pair_sort=12;
    printf("selected=%zu,%zu pairs=%zu nested=%zu\n",
        left,right,pairs,left*right);
    printf("merge heads=%zu row sort=%zu pair sort=%zu\n",
        heads,row_sort,pair_sort);
    printf("maximum bounded pairs=%zu\n",(size_t)16*16);
}
