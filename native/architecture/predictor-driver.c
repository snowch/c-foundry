#include <stdio.h>
#include <stddef.h>

int score_matches(int score, int threshold);
#define THRESHOLD 50

int main(void) {
    const int scores[] = {70, 60, 75, 10, 90, 80, 55, 20};
    unsigned count = 0;
    printf("threshold=%d outcomes=", THRESHOLD);
    for (size_t i = 0; i < sizeof scores / sizeof scores[0]; ++i) {
        int matches = score_matches(scores[i], THRESHOLD);
        putchar(matches ? 'T' : 'N');
        if (matches)
            ++count;
    }
    printf(" count=%u\n", count);
    return 0;
}
