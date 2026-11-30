#include "simd.h"
#include <string.h>

/* SSE2 is part of the x86-64 baseline; use C on other targets,
   even if the compiler accepts x86 intrinsics on 32-bit x86. */
#if defined(__x86_64__) && defined(__SSE2__) && !defined(FORCE_SCALAR)
#include <emmintrin.h>
#define LANES_SSE2 1
#else
#define LANES_SSE2 0
#endif

size_t filter_scalar(const uint32_t *scores, size_t n, uint32_t threshold, size_t *out) {
    size_t matches = 0;
    for (size_t i = 0; i < n; ++i)
        if (scores[i] >= threshold) out[matches++] = i;
    return matches;
}

size_t filter_lanes(const uint32_t *scores, size_t n, uint32_t threshold, size_t *out) {
#if LANES_SSE2
    size_t i = 0, matches = 0;
    const uint32_t thresholds[4] = {threshold, threshold, threshold, threshold};
    __m128i t;
    memcpy(&t, thresholds, sizeof t);
    const __m128i sign = _mm_set1_epi32(INT32_MIN);
    const __m128i biased_t = _mm_xor_si128(t, sign);
    for (; n - i >= 4; i += 4) {
        __m128i lane_values;
        memcpy(&lane_values, scores + i, sizeof lane_values);
        const __m128i biased_scores = _mm_xor_si128(lane_values, sign);
        const __m128i below = _mm_cmpgt_epi32(biased_t, biased_scores);
        const unsigned mask = (unsigned)(~_mm_movemask_ps(_mm_castsi128_ps(below))) & 15u;
        for (unsigned lane = 0; lane < 4; ++lane)
            if (mask & (1u << lane)) out[matches++] = i + lane;
    }
    for (; i < n; ++i)
        if (scores[i] >= threshold) out[matches++] = i;
    return matches;
#else
    return filter_scalar(scores, n, threshold, out);
#endif
}

const char *filter_backend(void) {
    return LANES_SSE2 ? "x86-64 SSE2" : "portable scalar";
}
