#ifndef FOUNDRY_SIMD_H
#define FOUNDRY_SIMD_H
#include <stddef.h>
#include <stdint.h>

/* scores points to n initialized values; out holds n size_t entries.
   Neither array overlaps the other. With n == 0 both may be NULL. */
size_t filter_scalar(const uint32_t *scores, size_t n, uint32_t threshold, size_t *out);
size_t filter_lanes(const uint32_t *scores, size_t n, uint32_t threshold, size_t *out);
const char *filter_backend(void);
#endif
