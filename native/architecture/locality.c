#include "locality.h"

int sum_rows(const int a[3][4]) {
    int sum = 0;
    for (int r = 0; r < 3; ++r)
        for (int c = 0; c < 4; ++c)
            sum += a[r][c];
    return sum;
}

int sum_columns(const int a[3][4]) {
    int sum = 0;
    for (int c = 0; c < 4; ++c)
        for (int r = 0; r < 3; ++r)
            sum += a[r][c];
    return sum;
}
