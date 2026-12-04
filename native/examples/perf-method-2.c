#include <stdio.h>
#include <stddef.h>
#include <stdbool.h>
typedef struct { unsigned sum, visits, ticks; } Trial;
static bool summarize(const Trial *t, size_t n,
                      unsigned *middle, unsigned *span) {
    if (n != 3) return false;
    unsigned samples[3];
    for (size_t i = 0; i < n; ++i) {
        if (t[i].sum != 15 || t[i].visits != 5) return false;
        samples[i] = t[i].ticks;
    }
    for (size_t i = 1; i < n; ++i)
        for (size_t j = i; j > 0 && samples[j] < samples[j-1]; --j) {
            unsigned x = samples[j]; samples[j] = samples[j-1]; samples[j-1] = x;
        }
    *middle = samples[1];
    *span = samples[2] - samples[0];
    return true;
}
int main(void) {
    Trial t[] = {{15,5,8},{15,5,2},{15,5,5}};
    unsigned middle = 99, span = 99;
    bool ok = summarize(t, 3, &middle, &span);
    printf("illustrative valid=%d median=%u range=%u\n", ok, middle, span);
    t[1].sum = 14; t[1].ticks = 1;
    ok = summarize(t, 3, &middle, &span);
    printf("wrong result accepted=%d retained=%u,%u\n", ok, middle, span);
    ok = summarize(t, 2, &middle, &span);
    printf("wrong trial count accepted=%d\n", ok);
    return 0;
}
