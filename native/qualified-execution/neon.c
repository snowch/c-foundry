#include "packed.h"
#include <arm_neon.h>

PackedResult count_neon(const int32_t *p, size_t n, int32_t limit) {
    PackedResult r = {0, 0, 4};
    size_t i = 0;
    const int32x4_t threshold = vdupq_n_s32(limit);
    for (; n - i >= 4; i += 4) {
        uint32x4_t matches = vcgeq_s32(vld1q_s32(p + i), threshold);
        /* True is all bits set; turn it into 1 before horizontal addition. */
        r.selected += vaddvq_u32(vshrq_n_u32(matches, 31));
        ++r.vectors;
    }
    for (; i < n; ++i) r.selected += p[i] >= limit;
    return r;
}
