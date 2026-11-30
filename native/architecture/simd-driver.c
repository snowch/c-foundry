#include "simd.h"
#include <stdio.h>

static void show(const char *name, const uint32_t *scores, size_t n, uint32_t threshold) {
    size_t scalar[9], lanes[9];
    size_t a = filter_scalar(scores, n, threshold, scalar);
    size_t b = filter_lanes(scores, n, threshold, lanes);
    printf("%s scalar:", name);
    for (size_t i = 0; i < a; ++i) printf(" %zu", scalar[i]);
    printf(" | lanes:");
    for (size_t i = 0; i < b; ++i) printf(" %zu", lanes[i]);
    printf("\n");
}

int main(void) {
    const uint32_t scores[] = {90, 80, 90, 7, 100, 90, 0, 0};
    const uint32_t multiple[] = {90, 7, 90, 7, 7, 90, 100, 7, 90};
    const uint32_t high[] = {0, UINT32_MAX, UINT32_C(2147483648), INT32_MAX, UINT32_MAX};
    const uint32_t threshold = 90;
    printf("backend=%s\n", filter_backend());
    show("empty", NULL, 0, threshold);
    show("short", scores, 3, threshold);
    show("full", scores, 4, threshold);
    show("tail", scores, 6, threshold);
    show("all", scores, 6, 0);
    show("none", scores, 6, UINT32_MAX);
    show("high", high, 5, UINT32_C(2147483648));
    show("two-full", multiple, 8, threshold);
    show("multi-tail", multiple, 9, threshold);
    return 0;
}
