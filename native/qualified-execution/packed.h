#ifndef CF_PACKED_H
#define CF_PACKED_H
#include <stddef.h>
#include <stdint.h>

typedef struct {
    size_t selected;
    size_t vectors;
    size_t lanes;
} PackedResult;

/* Input consists of n live, int32_t-aligned elements; no padding required. */
PackedResult count_neon(const int32_t *p, size_t n, int32_t limit);
PackedResult count_sve(const int32_t *p, size_t n, int32_t limit);
#endif
