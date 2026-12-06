#include <stdio.h>
#include <stdlib.h>

/* Bounded local diagnostic: allocated memory is read only while live.
   The starter forgets to release exactly one small owned allocation. */
static void report_total(void) {
    int *values = malloc(3 * sizeof *values);
    if (!values) exit(EXIT_FAILURE);
    values[0] = 7;
    values[1] = 11;
    values[2] = 13;
    printf("total=%d\n", values[0] + values[1] + values[2]);
    fflush(stdout);
    /* Repair: release the owned allocation here, after its last use. */
}

int main(void) {
    report_total();
    return 0;
}
