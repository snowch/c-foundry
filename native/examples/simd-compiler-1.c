#include <stdint.h>
#include <inttypes.h>
#include <stddef.h>
#include <stdio.h>

void add_arrays(uint32_t *out, const uint32_t *a,
                const uint32_t *b, size_t n) {
    for (size_t i = 0; i < n; ++i)
        out[i] = (uint32_t)((uint64_t)a[i] + b[i]);
}
int main(void) {
    uint32_t a[64], b[64], out[64];
    for (size_t i = 0; i < 64; ++i) {
        a[i] = (uint32_t)i;
        b[i] = 2;
    }
    add_arrays(out, a, b, 64);
    printf("first=%" PRIu32 " last=%" PRIu32 "\n", out[0], out[63]);
    return 0;
}
