#include <stdint.h>
#include <stddef.h>
#include <inttypes.h>
#include <stdio.h>
uint64_t ordinary(const uint32_t *a, size_t n) {
    uint64_t sum = 0;
    for (size_t i = 0; i < n; ++i) sum += a[i];
    return sum;
}
uint64_t pairs(const uint32_t *a, size_t n) {
    uint64_t x = 0, y = 0;
    size_t i = 0;
    while (n - i >= 2) { x += a[i]; y += a[i+1]; i += 2; }
    if (i < n) x += a[i];
    return x + y;
}
int main(void) {
    const uint32_t a[] = {1,2,3,4,5};
    printf("ordinary=%" PRIu64 " pairs=%" PRIu64 "\n", ordinary(a,5), pairs(a,5));
    printf("empty=%" PRIu64 " singleton=%" PRIu64 "\n", pairs(a,0), pairs(a,1));
    return 0;
}
