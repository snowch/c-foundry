#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <stdbool.h>
#include <string.h>

#ifdef REPORT_PATH
static size_t packed_entries;
#endif

#if defined(__aarch64__) && defined(__ARM_NEON) && !defined(FORCE_PORTABLE)
#include <arm_neon.h>
#define HAVE_NEON 1
#elif defined(__wasm_simd128__) && !defined(FORCE_PORTABLE)
#include <wasm_simd128.h>
#define HAVE_WASM_SIMD 1
#endif

static unsigned scalar_mask(const int32_t *p, int32_t limit) {
    unsigned bits = 0;
    for (size_t k = 0; k < 4; ++k)
        if (p[k] >= limit) bits |= 1u << k;
    return bits;
}

static unsigned target_mask(const int32_t *p, int32_t limit) {
#ifdef HAVE_NEON
#ifdef REPORT_PATH
    ++packed_entries;
#endif
    uint32x4_t selected = vcgeq_s32(vld1q_s32(p),vdupq_n_s32(limit));
    uint32_t lanes[4];
    vst1q_u32(lanes,selected);
    unsigned mask = 0;
    for (size_t k = 0; k < 4; ++k) if (lanes[k]) mask |= 1u << k;
    return mask;
#elif defined(HAVE_WASM_SIMD)
#ifdef REPORT_PATH
    ++packed_entries;
#endif
    v128_t selected = wasm_i32x4_ge(wasm_v128_load(p),wasm_i32x4_splat(limit));
    return (unsigned)wasm_i32x4_bitmask(selected);
#else
    return scalar_mask(p,limit);
#endif
}
#ifdef REPORT_PATH
static const char *capability_name(void) {
#ifdef HAVE_NEON
    return "NEON target";
#elif defined(HAVE_WASM_SIMD)
    return "Wasm SIMD target";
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
