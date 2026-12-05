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

/* Unsigned sum modulo 2^32, with no signed overflow. */
static uint32_t scalar_add(uint32_t a, uint32_t b) {
    return (uint32_t)((uint64_t)a + b);
}

static size_t add(const uint32_t *a, const uint32_t *b,
                  uint32_t *out, size_t n) {
    size_t i = 0, packed = 0;
#if PACKED
    for (; n-i >= 4; i += 4) {
        v128_t x = wasm_v128_load(a+i);
        v128_t y = wasm_v128_load(b+i);
        wasm_v128_store(out+i, wasm_i32x4_add(x,y));
        ++packed;
    }
#endif
    for (; i < n; ++i) out[i] = scalar_add(a[i],b[i]);
    return packed;
}

int main(void) {
    const uint32_t a[] = {UINT32_MAX,0,7,9,1,8,UINT32_MAX,5,6};
    const uint32_t b[] = {2,0,3,UINT32_MAX,5,8,1,0,3};
    size_t batches = 0;
    for (size_t n = 0; n <= sizeof a/sizeof a[0]; ++n) {
        /* Three exact-size allocations; zero length makes no accesses. */
        uint32_t *x = n ? malloc(n*sizeof *x) : NULL;
        uint32_t *y = n ? malloc(n*sizeof *y) : NULL;
        uint32_t *out = n ? malloc(n*sizeof *out) : NULL;
        if (n && (!x || !y || !out)) {
            free(x); free(y); free(out); return 1;
        }
        for (size_t i = 0; i < n; ++i) { x[i]=a[i]; y[i]=b[i]; }
        size_t packed = add(x,y,out,n);
        int ok = packed == (PACKED ? n/4 : 0);
        batches += packed;
        printf("n=%zu:",n);
        for (size_t i = 0; i < n; ++i) {
            if (out[i] != scalar_add(a[i],b[i])) ok = 0;
            printf(" %" PRIu32,out[i]);
        }
        puts("");
        free(x); free(y); free(out);
        if (!ok) return 1;
    }
    /* Four-byte-aligned data, deliberately not aligned to sixteen bytes. */
    _Alignas(16) uint32_t x[5] = {99,1,2,3,4};
    _Alignas(16) uint32_t y[5] = {99,5,6,7,8};
    _Alignas(16) uint32_t z[5] = {99,0,0,0,0};
    size_t packed = add(x+1,y+1,z+1,4);
    if (packed != (PACKED ? 1u : 0u) || z[0] != 99) return 1;
    for (size_t i = 1; i <= 4; ++i)
        if (z[i] != scalar_add(x[i],y[i])) return 1;
    printf("offset: %" PRIu32 " %" PRIu32 " %" PRIu32 " %" PRIu32 "\n",
           z[1],z[2],z[3],z[4]);
    batches += packed;
#ifdef REPORT_PATH
    printf("SIMD128 compiled=%d vector batches=%zu\n",PACKED,batches);
#else
    (void)batches;
#endif
    return 0;
}
