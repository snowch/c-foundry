#include "cache-geometry.h"

struct matrix_scan scan_rows(const int matrix[6][4])
{
    struct matrix_scan result = {0, 0};
    for (int row = 0; row < 6; ++row)
        for (int column = 0; column < 4; ++column) {
            result.sum += matrix[row][column];
            ++result.visits;
        }
    return result;
}

struct matrix_scan scan_columns(const int matrix[6][4])
{
    struct matrix_scan result = {0, 0};
    for (int column = 0; column < 4; ++column)
        for (int row = 0; row < 6; ++row) {
            result.sum += matrix[row][column];
            ++result.visits;
        }
    return result;
}
