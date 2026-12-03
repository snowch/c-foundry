#include <stdio.h>
#include <stddef.h>
static void show(const int *ids, size_t n, size_t width) {
    if (!width) { puts("width must be positive"); return; }
    size_t i = 0;
    while (n - i >= width) {
        printf("block %zu:", i);
        for (size_t k = 0; k < width; ++k) printf(" %d", ids[i+k]);
        puts("");
        i += width;
    }
    printf("tail %zu:", i);
    for (; i < n; ++i) printf(" %d", ids[i]);
    puts("");
}
int main(void) {
    const int ids[] = {30,10,50,20,40,60,70,80,90};
    const size_t width = 4;
    show(ids, 9, width);
    show(ids, 0, width);
    return 0;
}
