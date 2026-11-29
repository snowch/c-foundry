#ifndef C_FOUNDRY_PIPELINE_H
#define C_FOUNDRY_PIPELINE_H

#include <stddef.h>
#include <stdint.h>

/* Supply n initialized uint32_t elements, or n == 0 (no access).
 * Both functions return the sum modulo 2^32. */
uint32_t sum_one(const uint32_t *values, size_t n);
uint32_t sum_two(const uint32_t *values, size_t n);

#endif
