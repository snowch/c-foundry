#include "scheduler.h"

uint32_t dependency_sum(const uint32_t values[static 2])
{
    uint32_t a = values[0];
    uint32_t b = (uint32_t)((uintmax_t)a + 2);
    uint32_t c = values[1];
    uint32_t d = (uint32_t)((uintmax_t)b + c);
    return d;
}
