#include "scheduler.h"
#include <inttypes.h>
#include <stdio.h>

#ifndef FIRST
#define FIRST UINT32_C(7)
#endif

int main(void)
{
    const uint32_t values[] = {FIRST, UINT32_C(9)};
    const uint32_t zero[] = {0, 0};
    const uint32_t wrap[] = {UINT32_MAX, 9};
    printf("selected=%" PRIu32 "\n", dependency_sum(values));
    printf("zero=%" PRIu32 "\n", dependency_sum(zero));
    printf("wrap=%" PRIu32 "\n", dependency_sum(wrap));
    return 0;
}
