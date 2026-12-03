#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <stdbool.h>
#include <string.h>

#ifdef REPORT_PATH
static size_t packed_entries;
#endif

#if defined(__x86_64__) && (defined(__GNUC__) || defined(__clang__)) && !defined(FORCE_PORTABLE)
#include <emmintrin.h>
#define HAVE_SSE2_BASELINE 1
#endif

static unsigned scalar_mask(const int32_t *p, int32_t limit) {
    unsigned bits = 0;
    for (size_t k = 0; k < 4; ++k)
        if (p[k] >= limit) bits |= 1u << k;
    return bits;
}

static unsigned target_mask(const int32_t *p, int32_t limit) {
#ifdef HAVE_SSE2_BASELINE
#ifdef REPORT_PATH
    ++packed_entries;
#endif
    __m128i values;
    memcpy(&values,p,sizeof values);
    __m128i threshold = _mm_set1_epi32(limit);
    __m128i selected = _mm_or_si128(_mm_cmpgt_epi32(values,threshold),
                                    _mm_cmpeq_epi32(values,threshold));
    return (unsigned)_mm_movemask_ps(_mm_castsi128_ps(selected));
#else
    return scalar_mask(p,limit);
#endif
}
#ifdef REPORT_PATH
static const char *capability_name(void) {
#ifdef HAVE_SSE2_BASELINE
    return "SSE2 x86-64 baseline";
#else
    return "portable scalar";
#endif
}
#endif

static size_t select_rows(const int32_t *p, size_t n, int32_t limit,
                          size_t *out, bool force_scalar) {
    size_t count = 0, i = 0;
    for (; n-i >= 4; i += 4) {
        unsigned mask = force_scalar ? scalar_mask(p+i,limit) : target_mask(p+i,limit);
        for (size_t k = 0; k < 4; ++k)
            if (mask & (1u << k)) out[count++] = i+k;
    }
    for (; i < n; ++i) if (p[i] >= limit) out[count++] = i;
    return count;
}
int main(void) {
    const int32_t scores[] = {90,20,90,0,100,80,79,85,80};
    const int32_t limit = 80;
    size_t a[9], b[9];
#ifdef REPORT_PATH
    size_t packed_auto = 0, packed_forced = 0;
#endif
    for (size_t n = 0; n <= 9; ++n) {
#ifdef REPORT_PATH
        size_t before = packed_entries;
#endif
        size_t na = select_rows(scores,n,limit,a,true);
#ifdef REPORT_PATH
        packed_forced += packed_entries - before;
        before = packed_entries;
#endif
        size_t nb = select_rows(scores,n,limit,b,false);
#ifdef REPORT_PATH
        packed_auto += packed_entries - before;
#endif
        if (na != nb) return 1;
        for (size_t k = 0; k < na; ++k) if (a[k] != b[k]) return 1;
        printf("n=%zu:",n);
        for (size_t k = 0; k < nb; ++k) printf(" %zu",b[k]);
        puts("");
    }
#ifdef REPORT_PATH
    printf("capability=%s packed-auto=%zu packed-forced=%zu\n",
           capability_name(), packed_auto, packed_forced);
#endif
    return 0;
}
