#include <stdint.h>
/* n <= 1000; n initialized elements; NULL allowed for zero. */
#ifndef DRIVER_ONLY
#if defined(__ARM_FEATURE_SVE) && defined(LISTING_ONLY)
#include <arm_sve.h>
unsigned count_nonnegative(const int32_t *a, uint64_t n) {
    uint64_t i = 0;
    unsigned count = 0;
    while (i < n) {
        svbool_t live = svwhilelt_b32(i,n);
        svint32_t v = svld1_s32(live,a+i);
        count += (unsigned)svcntp_b32(live,svcmpge_n_s32(live,v,0));
        i += svcntw();
    }
    return count;
}
#elif defined(__wasm_simd128__)
#include <wasm_simd128.h>
unsigned count_nonnegative(const int32_t *a, uint64_t n) {
    uint64_t i = 0;
    unsigned count = 0;
    for (; n-i >= 4; i += 4) {
        v128_t selected = wasm_i32x4_ge(wasm_v128_load(a+i),wasm_i32x4_splat(0));
        unsigned bits = (unsigned)wasm_i32x4_bitmask(selected);
        for (unsigned k = 0; k < 4; ++k) count += (bits >> k) & 1u;
    }
    for (; i < n; ++i) if (a[i] >= 0) ++count;
    return count;
}
#else
unsigned count_nonnegative(const int32_t *a, uint64_t n) {
    unsigned count = 0;
    for (uint64_t i = 0; i < n; ++i) if (a[i] >= 0) ++count;
    return count;
}
#endif
#endif /* DRIVER_ONLY */

#ifndef LISTING_ONLY
#include <stdio.h>
#include <stdlib.h>
#ifdef SVE_RUNTIME
#include <sys/auxv.h>
#include <asm/hwcap.h>
#include <sys/prctl.h>
#endif

unsigned count_nonnegative(const int32_t *, uint64_t);
int main(void) {
#ifdef SVE_RUNTIME
    /* This driver is compiled at the default AArch64 Linux target. */
    if (!(getauxval(AT_HWCAP) & HWCAP_SVE)) {
        puts("SKIP SVE runtime: OS capability unavailable");
        return 77;
    }
    int vl = prctl(PR_SVE_GET_VL);
    if (vl < 0) {
        puts("SKIP SVE runtime: active vector length unavailable");
        return 77;
    }
    unsigned active_bytes = (unsigned)vl & PR_SVE_VL_LEN_MASK;
    if (!active_bytes || active_bytes > 256 || active_bytes % 16 != 0) return 1;
    unsigned lanes = active_bytes / 4;
    printf("SVE active vector bytes=%u\n",active_bytes);
#endif
    const int32_t fixture[] = {-1,0,1,-2,INT32_MIN,INT32_MAX,0,-1,2};
    for (unsigned n = 0; n <= 9; ++n) {
        int32_t *p = n ? malloc(n*sizeof *p) : NULL;
        if (n && !p) return 1;
        unsigned expected = 0;
        for (unsigned i = 0; i < n; ++i) {
            p[i] = fixture[i];
            if (fixture[i] >= 0) ++expected;
        }
        unsigned actual = count_nonnegative(p,n);
        free(p);
        if (actual != expected) return 2;
        printf("n=%u count=%u\n",n,actual);
    }
#ifdef SVE_RUNTIME
    /* These exact allocations cross the active vector width twice. */
    const unsigned sizes[] = {lanes-1,lanes,lanes+1,2*lanes+3};
    for (unsigned k=0; k<4; ++k) {
        unsigned n = sizes[k];
        int32_t *p = malloc(n*sizeof *p);
        if (!p) return 1;
        unsigned expected = 0;
        for (unsigned i=0; i<n; ++i) {
            p[i] = fixture[i%9];
            if (p[i] >= 0) ++expected;
        }
        unsigned actual = count_nonnegative(p,n);
        free(p);
        if (actual != expected) return 2;
        printf("SVE boundary n=%u count=%u\n",n,actual);
    }
#endif
    return 0;
}
#endif
