#include <stdio.h>
#include <stdlib.h>

#ifndef FIRST
#define FIRST 1
#endif

int main(void) {
    int local[4] = {FIRST, 2, 3, 4};
    int *allocated = malloc(sizeof local);
    if (!allocated) return 1;

    for (size_t i = 0; i < 4; ++i) {
        allocated[i] = local[i];
    }
    allocated[3] = 5;

    int local_sum = 0, allocated_sum = 0;
    for (size_t i = 0; i < 4; ++i) {
        local_sum += local[i];
        allocated_sum += allocated[i];
    }
    printf("local=%d allocated=%d\n", local_sum, allocated_sum);
    free(allocated);
    return 0;
}
