#ifndef C_FOUNDRY_LOCALITY_H
#define C_FOUNDRY_LOCALITY_H

/* Supply an initialized 3-by-4 array with each int in 0..1000.
 * Both functions read the same twelve ints and return their sum.
 * The bound keeps every intermediate sum representable even with 16-bit int. */
int sum_rows(const int a[3][4]);
int sum_columns(const int a[3][4]);

#endif
