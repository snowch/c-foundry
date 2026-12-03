/* Untimed source-order observation, compiled with PERF_TRACE in scan.c only. */
#include "scan.h"
#include <inttypes.h>
#include <stdio.h>

void perf_trace_index(size_t index) { printf(" %zu", index); }

static bool fixture(size_t rows, size_t cols, size_t tr, size_t tc) {
    uint32_t values[17*33];
    size_t n = rows * cols;
    for (size_t i=0; i<n; ++i) values[i]=7;
    for (size_t order=0; order<3; ++order) {
        ScanResult result;
        printf("trace %zux%zu tile=%zux%zu order=%zu:",rows,cols,tr,tc,order);
        if (!scan(values,rows,cols,tr,tc,(ScanOrder)order,&result)) return false;
        printf("\nsum=%" PRIu64 " visits=%zu\n",result.sum,result.visits);
        if (result.sum != 7*n || result.visits != n) return false;
    }
    return true;
}

int main(void) {
    return fixture(3,4,2,3) && fixture(17,33,16,32) && fixture(0,4,2,3) ? 0 : 1;
}
