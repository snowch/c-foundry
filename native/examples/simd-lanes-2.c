#include <stdint.h>
#include <inttypes.h>
#include <stdio.h>
#include <stddef.h>

static void add(const uint32_t *a, const uint32_t *b,
                uint32_t *out, size_t n, size_t width) {
    size_t i = 0;
    while (n - i >= width) {
        for (size_t k = 0; k < width; ++k)
            out[i+k] = (uint32_t)((uint64_t)a[i+k] + b[i+k]);
        i += width;
    }
    for (; i < n; ++i)
        out[i] = (uint32_t)((uint64_t)a[i] + b[i]);
}
int main(void) {
    const uint32_t a[] = {UINT32_MAX, 0, 7, 9, 1};
    const uint32_t b[] = {2, 0, 3, UINT32_MAX, 5};
    uint32_t out[5] = {0};
    const size_t width = 4;
    for (size_t n = 0; n <= 5; ++n) {
        add(a, b, out, n, width);
        printf("n=%zu full=%zu tail=%zu:", n, n / width, n % width);
        for (size_t i = 0; i < n; ++i) printf(" %" PRIu32, out[i]);
        puts("");
    }
    return 0;
}
