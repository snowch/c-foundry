#ifndef FOUNDRY_PREFETCH_H
#define FOUNDRY_PREFETCH_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define PREFETCH_LIMIT ((size_t)1048576)
typedef struct {
    uint64_t sum;
    size_t visits;
} PrefetchResult;

/* The caller owns n initialized uint32_t elements (or NULL for n=0).
 * Both variants reject invalid arguments before reading or publishing. */
bool scan_without_hint(const uint32_t *a, size_t n, size_t distance, PrefetchResult *out);
bool scan_with_hint(const uint32_t *a, size_t n, size_t distance, PrefetchResult *out);
#endif
