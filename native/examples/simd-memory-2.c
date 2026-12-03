#include <stdio.h>
#include <stddef.h>

static void select_scores(const unsigned *score, size_t n, unsigned limit) {
    size_t i = 0;
    printf("n=%zu:", n);
    for (; n - i >= 4; i += 4) {
        unsigned mask = 0;
        for (unsigned k = 0; k < 4; ++k)
            if (score[i+k] >= limit) mask |= 1u << k;
        printf(" mask=0x%x", mask);
        for (unsigned k = 0; k < 4; ++k)
            if (mask & (1u << k)) printf(" %zu", i+k);
    }
    for (; i < n; ++i)
        if (score[i] >= limit) printf(" %zu", i);
    puts("");
}
int main(void) {
    const unsigned score[] = {0, 80, 79, 100, 80};
    const unsigned limit = 80;
    for (size_t n = 0; n <= 5; ++n) select_scores(score, n, limit);
    return 0;
}
