#ifndef C_FOUNDRY_SCHEDULER_H
#define C_FOUNDRY_SCHEDULER_H
#include <stdint.h>

/* Two initialized uint32_t elements. Defined modulo-2^32 result. */
uint32_t dependency_sum(const uint32_t values[static 2]);
#endif
