/* Independently check rejection before visiting or publishing output.
   No libc calls: the same contract also permits freestanding target checks. */
#include "scan.h"
#ifdef PERF_CONTRACT_TRACE
#include <stdlib.h>
static bool allow_visits=false;
void perf_trace_index(size_t index) { (void)index; if (!allow_visits) exit(9); }
#endif
#ifdef PERF_CONTRACT_REPORT
#include <limits.h>
#include <stdio.h>
#endif

static bool unchanged(ScanResult r) {
    return r.sum == UINT64_C(123) && r.visits == 456;
}

int main(void) {
    uint32_t a[4]={1,2,3,4};
    ScanResult out={123,456};
    if (scan(a,SIZE_MAX,2,1,1,ROW_ORDER,&out) || !unchanged(out)) return 1;
    if (scan(NULL,1,1,1,1,ROW_ORDER,&out) || !unchanged(out)) return 2;
    if (scan(a,1,1,0,1,TILE_ORDER,&out) || !unchanged(out)) return 3;
    if (scan(a,1,1,1,1,(ScanOrder)99,&out) || !unchanged(out)) return 4;
    if (scan(a,1,1,1,1,ROW_ORDER,NULL) || !unchanged(out)) return 5;
#if SIZE_MAX > UINT64_C(4294967297)
    /* This impossible sum extent must reject before reading the small array. */
    size_t too_many=(size_t)UINT64_C(4294967298);
    if (scan(a,too_many,1,1,1,ROW_ORDER,&out) || !unchanged(out)) return 6;
#endif
#ifdef PERF_CONTRACT_TRACE
    allow_visits=true;
#endif
    if (!scan(a,2,2,1,2,TILE_ORDER,&out) || out.sum!=10 || out.visits!=4) return 7;
    if (!scan(NULL,0,2,1,1,ROW_ORDER,&out) || out.sum!=0 || out.visits!=0) return 8;
#ifdef PERF_CONTRACT_REPORT
    printf("size_t bits=%zu sum-bound=%s\n",sizeof(size_t)*CHAR_BIT,
#if SIZE_MAX > UINT64_C(4294967297)
           "runtime"
#else
           "implicit"
#endif
    );
#endif
    return 0;
}
