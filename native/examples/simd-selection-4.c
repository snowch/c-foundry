#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>

enum { MAX_LANES = 4 };
/* Contract: n <= 4; map_n == n; arrays have n initialized inputs or
 * n writable outputs, in distinct non-overlapping buffers. Zero uses NULL.
 * Both maps must be permutations of 0..n-1. Failure writes no output. */
static bool permute(const int *in, size_t n, const size_t *map,
                    size_t map_n, int *out, bool scatter) {
    if (n > MAX_LANES || map_n != n) return false;
    bool seen[MAX_LANES] = {false};
    int staged[MAX_LANES];
    for (size_t i = 0; i < n; ++i) {
        size_t k = map[i];
        if (k >= n || seen[k]) return false;
        seen[k] = true;
        if (scatter) staged[k] = in[i];
        else staged[i] = in[k];
    }
    /* Every destination has exactly one value now. */
    for (size_t i = 0; i < n; ++i) out[i] = staged[i];
    return true;
}
static void print_values(const char *label, const int *p, size_t n) {
    printf("%s:",label);
    for (size_t i = 0; i < n; ++i) printf(" %d",p[i]);
    puts("");
}
int main(void) {
    const int values[] = {11,22,33,44};
    const size_t shuffle[] = {2,0,3,1};
    const size_t destinations[] = {3,1,0,2};
    const size_t duplicate[] = {3,1,1,2};
    const size_t outside[] = {3,1,4,2};
    int shuffled[4], out[4];
    if (!permute(values,4,shuffle,4,shuffled,false) ||
        !permute(shuffled,4,destinations,4,out,true)) return 1;
    print_values("shuffle",shuffled,4);
    print_values("scatter",out,4);
    if (permute(shuffled,4,duplicate,4,out,true) ||
        permute(shuffled,4,outside,4,out,true) ||
        permute(shuffled,4,destinations,3,out,true)) return 1;
    print_values("after rejected maps",out,4);
    if (!permute(NULL,0,NULL,0,NULL,true)) return 1;
    puts("empty succeeds");
    return 0;
}
