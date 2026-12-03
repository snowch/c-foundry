#include <stdint.h>
#include <inttypes.h>
#include <stdio.h>
#include <stddef.h>
#include <stdbool.h>

static bool reduce(const uint32_t *a, size_t n, uint64_t *sum,
                   uint32_t *lo, uint32_t *hi) {
    *sum = 0;
    if (!n) return false;
    *lo = *hi = a[0];
    for (size_t i = 0; i < n; ++i) {
        *sum += (uint64_t)a[i];
        if (a[i] < *lo) *lo = a[i];
        if (a[i] > *hi) *hi = a[i];
    }
    return true;
}
int main(void) {
    const uint32_t a[] = {UINT32_MAX, 1, UINT32_MAX};
    uint64_t sum;
    uint32_t lo = 77, hi = 77;
    bool has = reduce(a, 0, &sum, &lo, &hi);
    printf("empty=%d sum=%" PRIu64 " unchanged=%d\n", !has, sum, lo==77 && hi==77);
    has = reduce(a, 3, &sum, &lo, &hi);
    if (has) printf("sum=%" PRIu64 " min=%" PRIu32 " max=%" PRIu32 "\n", sum, lo, hi);
    return 0;
}
