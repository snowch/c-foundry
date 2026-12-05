#include <stdbool.h>
#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>

#if defined(__x86_64__) && (defined(__GNUC__) || defined(__clang__)) && !defined(FORCE_PORTABLE)
#include <immintrin.h>
#define CAN_BUILD_AVX512F 1
#endif

#ifdef REPORT_PATH
static unsigned wide_entries;
#endif
/* Contract: 1 <= n <= 16; exactly n initialized int32_t elements. */
static unsigned scalar_mask(const int32_t *p, size_t n, int32_t limit) {
    unsigned bits = 0;
    for (size_t i = 0; i < n; ++i)
        if (p[i] >= limit) bits |= 1u << i;
    return bits;
}
#ifdef CAN_BUILD_AVX512F
__attribute__((target("avx512f")))
static unsigned wide_mask(const int32_t *p, size_t n, int32_t limit) {
#ifdef REPORT_PATH
    ++wide_entries;
#endif
    /* 32-bit unsigned shift, n at most 16 on this guarded target. */
    __mmask16 live = (__mmask16)((1u << n)-1u);
    __m512i v = _mm512_maskz_loadu_epi32(live,p);
    return _mm512_mask_cmpge_epi32_mask(live,v,_mm512_set1_epi32(limit));
}
#endif
static bool available(void) {
#ifdef CAN_BUILD_AVX512F
    return __builtin_cpu_supports("avx512f") != 0;
#else
    return false;
#endif
}
/* Output length at least n; input/output distinct; n=0 allows NULL. */
static size_t select_rows(const int32_t *p, size_t n, int32_t limit,
                          size_t *out, bool force_scalar) {
    size_t count = 0, i = 0;
    bool use_wide = !force_scalar && available();
    while (i < n) {
        size_t live = n-i < 16 ? n-i : 16;
        unsigned mask;
#ifdef CAN_BUILD_AVX512F
        if (use_wide) mask = wide_mask(p+i,live,limit);
        else
#else
        (void)use_wide;
#endif
        mask = scalar_mask(p+i,live,limit);
        for (size_t k = 0; k < live; ++k)
            if (mask & (1u << k)) out[count++] = i+k;
        i += live;
    }
    return count;
}
int main(void) {
    const int32_t fixture[] = {-1,0,1,-2,INT32_MIN,INT32_MAX,0,-1,2,
                               -3,1,0,-4,3,-5,0,1};
    const int32_t limit = 0;
#ifdef REPORT_PATH
    unsigned forced = 0, automatic = 0;
#endif
    for (size_t n = 0; n <= 17; ++n) {
        int32_t *p = n ? malloc(n*sizeof *p) : NULL;
        size_t *a = n ? malloc(n*sizeof *a) : NULL;
        size_t *b = n ? malloc(n*sizeof *b) : NULL;
        if (n && (!p || !a || !b)) {
            free(p); free(a); free(b); return 1;
        }
        for (size_t k = 0; k < n; ++k) p[k] = fixture[k];
#ifdef REPORT_PATH
        unsigned before = wide_entries;
#endif
        size_t na = select_rows(p,n,limit,a,true);
#ifdef REPORT_PATH
        forced += wide_entries-before;
        before = wide_entries;
#endif
        size_t nb = select_rows(p,n,limit,b,false);
#ifdef REPORT_PATH
        automatic += wide_entries-before;
#endif
        bool equal = na == nb && na <= n;
        for (size_t k = 0; equal && k < na; ++k) equal = a[k] == b[k];
        if (equal) {
            printf("n=%zu:",n);
            for (size_t k = 0; k < nb; ++k) printf(" %zu",b[k]);
            puts("");
        }
        free(p); free(a); free(b);
        if (!equal) return 2;
    }
#ifdef REPORT_PATH
    printf("capability=%s packed-auto=%u packed-forced=%u\n",
           available() ? "AVX512F runtime supported" : "portable scalar",
           automatic,forced);
#endif
    return 0;
}
