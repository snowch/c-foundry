#include <stdio.h>
#include <stddef.h>

int main(void) {
    unsigned char a[] = {2, 4, 6, 8, 10};
    const size_t n = sizeof a / sizeof a[0];
    const size_t width = 4;
    size_t i = 0;
    while (n - i >= width) {
        printf("batch at %zu:", i);
        for (size_t k = 0; k < width; ++k) printf(" %u", (unsigned)a[i+k]);
        puts("");
        i += width;
    }
    for (; i < n; ++i) printf("tail %zu: %u\n", i, (unsigned)a[i]);
    printf("stride=%zu distance=%td\n", sizeof a[0], &a[3] - &a[0]);
    return 0;
}
