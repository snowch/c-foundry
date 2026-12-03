#include <stdint.h>
#include <inttypes.h>
#include <stddef.h>
#include <stdio.h>

void ordinary(uint32_t *out, const uint32_t *in, size_t n) {
    for (size_t i = 0; i < n; ++i)
        out[i] = (uint32_t)((uint64_t)in[i] + 3);
}
void disjoint(uint32_t *restrict out, const uint32_t *restrict in, size_t n) {
    for (size_t i = 0; i < n; ++i)
        out[i] = (uint32_t)((uint64_t)in[i] + 3);
}
static void show(const char *label, const uint32_t *a) {
    printf("%s: %" PRIu32 " %" PRIu32 " %" PRIu32 "\n",
           label, a[0], a[1], a[2]);
}
int main(void) {
    uint32_t input[] = {1, 4, 7}, output[3], reference[3];
    ordinary(reference, input, 3);
    disjoint(output, input, 3);
    show("ordinary", reference);
    show("disjoint", output);
    ordinary(input, input, 3);
    show("in-place", input);
    return 0;
}
