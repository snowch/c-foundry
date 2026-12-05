#include "prefetch.h"

#ifndef PREFETCH_NAME
#error Build this source separately for each named scan variant.
#endif

bool PREFETCH_NAME(const uint32_t *a, size_t n, size_t distance, PrefetchResult *out) {
    if (!out || (n && !a) || n > PREFETCH_LIMIT || !distance || distance > PREFETCH_LIMIT)
        return false;
    PrefetchResult result = {0, 0};
    for (size_t i = 0; i < n; ++i) {
#ifdef PREFETCH_HINT
        /* Check the remaining extent before even forming the future pointer.
         * The hint is advisory: it does not read a C value or promise residency. */
        if (distance < n - i)
            __builtin_prefetch(a + i + distance, 0, 3);
#endif
        result.sum += a[i];
        ++result.visits;
    }
    *out = result;
    return true;
}
