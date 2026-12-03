#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <stdbool.h>
#include <string.h>


#ifdef REPORT_PATH
static size_t packed_entries;
#endif

#if defined(__x86_64__) && (defined(__GNUC__) || defined(__clang__)) && !defined(FORCE_PORTABLE)
#include <immintrin.h>
#define CAN_BUILD_AVX2 1
#endif
static unsigned scalar_mask(const int32_t *p, int32_t limit) {
    unsigned bits = 0;
    for (size_t k = 0; k < 8; ++k)
        if (p[k] >= limit) bits |= 1u << k;
    return bits;
}
#ifdef CAN_BUILD_AVX2
__attribute__((target("avx2")))
static unsigned avx2_mask(const int32_t *p, int32_t limit) {
#ifdef REPORT_PATH
    ++packed_entries;
#endif
    __m256i values;
    memcpy(&values,p,sizeof values);
    __m256i threshold = _mm256_set1_epi32(limit);
    __m256i selected = _mm256_or_si256(_mm256_cmpgt_epi32(values,threshold),
                                      _mm256_cmpeq_epi32(values,threshold));
    return (unsigned)_mm256_movemask_ps(_mm256_castsi256_ps(selected));
}
#endif
static bool avx2_available(void) {
#ifdef CAN_BUILD_AVX2
    return __builtin_cpu_supports("avx2") != 0;
#else
    return false;
#endif
}
static size_t select_rows(const int32_t *p, size_t n, int32_t limit,
                          size_t *out, bool force_scalar) {
    size_t count = 0, i = 0;
    bool use_avx2 = !force_scalar && avx2_available();
    for (; n-i >= 8; i += 8) {
        unsigned mask;
#ifdef CAN_BUILD_AVX2
        if (use_avx2) mask = avx2_mask(p+i,limit);
        else
#else
        (void)use_avx2;
#endif
        mask = scalar_mask(p+i,limit);
        for (size_t k = 0; k < 8; ++k)
            if (mask & (1u << k)) out[count++] = i+k;
    }
    for (; i < n; ++i) if (p[i] >= limit) out[count++] = i;
    return count;
}
#ifdef REPORT_PATH
static const char *capability_name(void) {
    return avx2_available() ? "AVX2 runtime supported" : "portable scalar";
}
#endif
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
