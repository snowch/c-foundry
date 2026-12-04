#include <stdio.h>
#include <stddef.h>
enum { ROWS = 3, COLS = 4 };
int main(void) {
    const unsigned a[ROWS * COLS] = {1,2,3,4,5,6,7,8,9,10,11,12};
    unsigned long row = 0, col = 0;
    size_t row_visits = 0, col_visits = 0;
    for (size_t r = 0; r < ROWS; ++r)
        for (size_t c = 0; c < COLS; ++c) {
            row += a[r * COLS + c];
            ++row_visits;
        }
    for (size_t c = 0; c < COLS; ++c)
        for (size_t r = 0; r < ROWS; ++r) {
            col += a[r * COLS + c];
            ++col_visits;
        }
    printf("row=%lu visits=%zu\n", row, row_visits);
    printf("column=%lu visits=%zu\n", col, col_visits);
    return 0;
}
