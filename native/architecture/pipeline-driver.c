#include "pipeline.h"

#include <inttypes.h>
#include <stdio.h>

#ifndef FIRST
#define FIRST UINT32_C(1)
#endif

int main(void)
{
    const uint32_t values[] = {FIRST, 2, 3, 4, 5};
    const uint32_t wrap[] = {UINT32_MAX, 2, 3};
    const struct {
        const char *name;
        const uint32_t *data;
        size_t count;
        uint32_t expected;
    } cases[] = {
        {"empty", NULL, 0, 0},
        {"one", values, 1, FIRST},
        {"even", values, 4, (uint32_t)((uintmax_t)FIRST + 9)},
        {"odd", values, 5, (uint32_t)((uintmax_t)FIRST + 14)},
        {"wrap", wrap, 3, 4},
    };
    for (size_t i = 0; i < sizeof cases / sizeof cases[0]; ++i) {
        uint32_t one = sum_one(cases[i].data, cases[i].count);
        uint32_t two = sum_two(cases[i].data, cases[i].count);
        printf("%s: one=%" PRIu32 " two=%" PRIu32 "\n", cases[i].name, one, two);
        if (one != cases[i].expected || two != cases[i].expected) {
            return 1;
        }
    }
    return 0;
}
