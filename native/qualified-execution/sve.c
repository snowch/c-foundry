#include "packed.h"
#include <arm_sve.h>

PackedResult count_sve(const int32_t *p, size_t n, int32_t limit) {
    PackedResult r = {0, 0, svcntw()};
    for (size_t i = 0; i < n;) {
        svbool_t live = svwhilelt_b32((uint64_t)i, (uint64_t)n);
        svint32_t values = svld1_s32(live, p + i);
        svbool_t hits = svcmpge_n_s32(live, values, limit);
        r.selected += svcntp_b32(live, hits);
        ++r.vectors;
        /* Advance to the end, never form a pointer beyond the live input. */
        i += (n - i < r.lanes) ? n - i : r.lanes;
    }
    return r;
}
