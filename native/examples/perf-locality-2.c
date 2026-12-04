#include <stddef.h>
#include <stdio.h>
#include <stdbool.h>
enum { ROWS = 3, COLS = 4 };
static bool check(size_t rows, size_t cols, size_t tr, size_t tc, size_t *visits) {
    if (rows > ROWS || cols > COLS || tr == 0 || tc == 0) return false;
    bool seen[ROWS * COLS] = {false};
    size_t count = 0;
    for (size_t rb = 0; rb < rows;) {
        size_t re = rb + (tr < rows-rb ? tr : rows-rb);
        for (size_t cb = 0; cb < cols;) {
            size_t ce = cb + (tc < cols-cb ? tc : cols-cb);
            for (size_t r = rb; r < re; ++r)
                for (size_t c = cb; c < ce; ++c) {
                    size_t k = r * COLS + c;
                    if (seen[k]) return false;
                    seen[k] = true;
                    ++count;
                }
            cb = ce;
        }
        rb = re;
    }
    if (count != rows * cols) return false;
    *visits = count;
    return true;
}
int main(void) {
    size_t n = 99;
    bool ok = check(3,4,2,3,&n);
    printf("odd edges=%d visits=%zu\n", ok,n);
    ok = check(3,4,1,1,&n);
    printf("one=%d visits=%zu\n", ok,n);
    ok = check(3,4,8,8,&n);
    printf("large=%d visits=%zu\n", ok,n);
    ok = check(0,4,2,3,&n);
    printf("empty=%d visits=%zu\n", ok,n);
    ok = check(3,4,0,3,&n);
    printf("invalid=%d retained=%zu\n", ok,n);
    return 0;
}
