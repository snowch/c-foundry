#include "cache-geometry.h"
#include <stdio.h>

#ifndef LAST
#define LAST 24
#endif
_Static_assert(LAST >= 0 && LAST <= 1000, "LAST must be in 0..1000");

int main(void)
{
    const int matrix[6][4] = {
        {1, 2, 3, 4},
        {5, 6, 7, 8},
        {9, 10, 11, 12},
        {13, 14, 15, 16},
        {17, 18, 19, 20},
        {21, 22, 23, LAST}
    };
    struct matrix_scan rows = scan_rows(matrix);
    struct matrix_scan columns = scan_columns(matrix);

    printf("int bytes=%zu row bytes=%zu matrix bytes=%zu\n",
           sizeof matrix[0][0], sizeof matrix[0], sizeof matrix);
    printf("last=%d rows=%d visits=%u columns=%d visits=%u\n",
           LAST, rows.sum, rows.visits, columns.sum, columns.visits);
    return rows.sum != 276 + LAST || columns.sum != 276 + LAST ||
           rows.visits != 24 || columns.visits != 24;
}
