#include <stdint.h>
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <stddef.h>

#if defined(__wasm_simd128__) && !defined(FORCE_PORTABLE)
#include <wasm_simd128.h>
#define PACKED 1
#else
#define PACKED 0
#endif

struct masks { unsigned signed_bits, unsigned_bits; size_t packed; };

/* The fixture has at most nine elements: its masks fit in unsigned. */
static struct masks compare(const int32_t *p, size_t n,
                            int32_t s, uint32_t u) {
    struct masks m = {0,0,0};
    size_t i = 0;
#if PACKED
    for (; n-i >= 4; i += 4) {
        v128_t x = wasm_v128_load(p+i);
        unsigned sm = (unsigned)wasm_i32x4_bitmask(
            wasm_i32x4_ge(x,wasm_i32x4_splat(s)));
        unsigned um = (unsigned)wasm_i32x4_bitmask(
            wasm_u32x4_ge(x,wasm_u32x4_splat(u)));
        m.signed_bits |= sm << i;
        m.unsigned_bits |= um << i;
        ++m.packed;
    }
#endif
    for (; i < n; ++i) {
        if (p[i] >= s) m.signed_bits |= 1u << i;
        if ((uint32_t)p[i] >= u) m.unsigned_bits |= 1u << i;
    }
    return m;
}

int main(void) {
    const int32_t values[] = {INT32_MIN,-1,0,INT32_MAX,-2,1,-3,7,-1};
    const int32_t signed_limit = -1;
    const uint32_t unsigned_limit = UINT32_C(2147483648);
    size_t batches = 0;
    for (size_t n = 0; n <= sizeof values/sizeof values[0]; ++n) {
        int32_t *p = n ? malloc(n*sizeof *p) : NULL;
        if (n && !p) return 1;
        for (size_t i = 0; i < n; ++i) p[i] = values[i];
        const struct masks m = compare(p,n,signed_limit,unsigned_limit);
        unsigned a = 0, b = 0;
        /* Independent scalar oracle, not a second call to compare(). */
        for (size_t i = 0; i < n; ++i) {
            if (values[i] >= signed_limit) a |= 1u << i;
            if ((uint32_t)values[i] >= unsigned_limit) b |= 1u << i;
        }
        free(p);
        if (m.signed_bits != a || m.unsigned_bits != b ||
            m.packed != (PACKED ? n/4 : 0)) return 1;
        printf("n=%zu signed=0x%03x unsigned=0x%03x\n",n,m.signed_bits,m.unsigned_bits);
        batches += m.packed;
    }
#ifdef REPORT_PATH
    printf("SIMD128 compiled=%d vector batches=%zu\n",PACKED,batches);
#else
    (void)batches;
#endif
    return 0;
}
