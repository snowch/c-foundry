#include <stdio.h>
#include <stddef.h>
static void select_rows(const int *scores, size_t n, int limit) {
    size_t i = 0;
    for (; n-i >= 4; i += 4) {
        unsigned mask = 0;
        for (size_t k = 0; k < 4; ++k)
            if (scores[i+k] >= limit) mask |= 1u << k;
        printf("mask %zu=0x%x:", i, mask);
        for (size_t k = 0; k < 4; ++k)
            if (mask & (1u << k)) printf(" %zu", i+k);
        puts("");
    }
    printf("tail:");
    for (; i < n; ++i) if (scores[i] >= limit) printf(" %zu", i);
    puts("");
}
int main(void) {
    const int scores[] = {90,20,90,0,100,80,79,85,80};
    const int limit = 80;
    select_rows(scores, 9, limit);
    select_rows(scores, 0, limit);
    return 0;
}
