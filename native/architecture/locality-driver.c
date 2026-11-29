#include "locality.h"
#include <stdio.h>

#ifndef FIRST
#define FIRST 1
#endif
_Static_assert(FIRST >= 0 && FIRST <= 1000, "FIRST must be in 0..1000");

int main(void) {
    const int a[3][4] = {
        {FIRST, 2, 3, 4},
        {5, 6, 7, 8},
        {9, 10, 11, 12}
    };
    int rows = sum_rows(a);
    int columns = sum_columns(a);
    printf("int bytes=%zu row bytes=%zu array bytes=%zu\n",
           sizeof a[0][0], sizeof a[0], sizeof a);
    printf("first=%d rows=%d columns=%d\n", FIRST, rows, columns);
    return rows != FIRST + 77 || columns != FIRST + 77;
}
