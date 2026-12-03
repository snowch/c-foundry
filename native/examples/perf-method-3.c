#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <stdbool.h>
static bool extent(size_t rows, size_t cols, size_t *out) {
    if (cols != 0 && rows > SIZE_MAX / cols) return false;
    *out = rows * cols;
    return true;
}
static bool elapsed(bool clock_ok, unsigned start, unsigned end,
                    unsigned *out) {
    if (!clock_ok || end < start) return false;
    *out = end - start;
    return true;
}
int main(void) {
    size_t n = 99;
    bool ok = extent(3, 4, &n);
    printf("extent=%d size=%zu\n", ok, n);
    ok = extent(SIZE_MAX, 2, &n);
    printf("overflow=%d retained=%zu\n", ok, n);
    ok = extent(0, 4, &n);
    printf("empty=%d size=%zu\n", ok, n);
    unsigned dt = 99;
    ok = elapsed(true, 10, 15, &dt);
    printf("elapsed=%d ticks=%u\n", ok, dt);
    ok = elapsed(true, 15, 10, &dt);
    printf("reversed=%d retained=%u\n", ok, dt);
    ok = elapsed(false, 10, 20, &dt);
    printf("failed=%d retained=%u\n", ok, dt);
    ok = elapsed(true, 10, 10, &dt);
    printf("zero=%d ticks=%u\n", ok, dt);
    return 0;
}
