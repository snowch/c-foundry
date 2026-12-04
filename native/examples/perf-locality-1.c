#include <stddef.h>
#include <stdio.h>
enum { ROWS = 3, COLS = 4 };
static void visit(const unsigned *a, size_t r, size_t c) {
    printf(" %u", a[r * COLS + c]);
}
int main(void) {
    const unsigned a[ROWS * COLS] = {1,2,3,4,5,6,7,8,9,10,11,12};
    printf("row:");
    for (size_t r = 0; r < ROWS; ++r)
        for (size_t c = 0; c < COLS; ++c) visit(a,r,c);
    printf("\ncolumn:");
    for (size_t c = 0; c < COLS; ++c)
        for (size_t r = 0; r < ROWS; ++r) visit(a,r,c);
    size_t tr = 2, tc = 3;
    printf("\ntile:");
    for (size_t rb = 0; rb < ROWS; rb += tr) {
        size_t re = rb + (ROWS-rb < tr ? ROWS-rb : tr);
        for (size_t cb = 0; cb < COLS; cb += tc) {
            size_t ce = cb + (COLS-cb < tc ? COLS-cb : tc);
            for (size_t r = rb; r < re; ++r)
                for (size_t c = cb; c < ce; ++c) visit(a,r,c);
        }
    }
    puts("");
    return 0;
}
