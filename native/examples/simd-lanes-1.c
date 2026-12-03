#include <stdint.h>
#include <inttypes.h>
#include <stdio.h>
#include <stddef.h>

int main(void) {
    const uint32_t a[] = {UINT32_MAX, 0, 7, 9, 1};
    const uint32_t b[] = {2, 0, 3, UINT32_MAX, 5};
    const size_t n = sizeof a / sizeof a[0];
    for (size_t i = 0; i < n; ++i) {
        uint32_t sum = (uint32_t)((uint64_t)a[i] + b[i]);
        printf("%s%" PRIu32, i ? "," : "", sum);
    }
    puts("");
    return 0;
}
