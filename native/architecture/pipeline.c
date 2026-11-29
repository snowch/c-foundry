#include "pipeline.h"

uint32_t sum_one(const uint32_t *values, size_t n)
{
    uint32_t sum = 0;
    for (size_t i = 0; i < n; ++i) {
        sum = (uint32_t)((uintmax_t)sum + values[i]);
    }
    return sum;
}

uint32_t sum_two(const uint32_t *values, size_t n)
{
    uint32_t even = 0;
    uint32_t odd = 0;
    size_t i = 0;
    while (n - i >= 2) {
        even = (uint32_t)((uintmax_t)even + values[i]);
        odd = (uint32_t)((uintmax_t)odd + values[i + 1]);
        i += 2;
    }
    if (i < n) {
        even = (uint32_t)((uintmax_t)even + values[i]);
    }
    return (uint32_t)((uintmax_t)even + odd);
}
