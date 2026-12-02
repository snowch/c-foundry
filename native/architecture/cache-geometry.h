#ifndef C_FOUNDRY_CACHE_GEOMETRY_H
#define C_FOUNDRY_CACHE_GEOMETRY_H

/* All 24 input values are initialized and in 0..1000. The largest
 * sum is 24000, representable even on a target with 16-bit int. */
struct matrix_scan {
    int sum;
    unsigned visits;
};

struct matrix_scan scan_rows(const int matrix[6][4]);
struct matrix_scan scan_columns(const int matrix[6][4]);

#endif
