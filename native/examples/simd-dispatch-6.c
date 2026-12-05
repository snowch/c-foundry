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

struct selection { size_t count, packed; int64_t sum; };

/* At most nine input rows; a signed 64-bit sum cannot overflow. */
static struct selection select_rows(const int32_t *scores, size_t n,
                                    int32_t limit, size_t *positions) {
    struct selection r = {0,0,0};
    size_t i = 0;
#if PACKED
    for (; n-i >= 4; i += 4) {
        v128_t x = wasm_v128_load(scores+i);
        v128_t selected = wasm_i32x4_ge(x,wasm_i32x4_splat(limit));
        unsigned bits = (unsigned)wasm_i32x4_bitmask(selected);
        for (size_t k = 0; k < 4; ++k)
            if (bits & (1u<<k)) positions[r.count++] = i+k;

        /* Clear rejected lanes, sign-extend before adding. */
        v128_t kept = wasm_v128_and(x,selected);
        v128_t lo = wasm_i64x2_extend_low_i32x4(kept);
        v128_t hi = wasm_i64x2_extend_high_i32x4(kept);
        v128_t sums = wasm_i64x2_add(lo,hi);
        r.sum += wasm_i64x2_extract_lane(sums,0)
               + wasm_i64x2_extract_lane(sums,1);
        ++r.packed;
    }
#endif
    for (; i < n; ++i) {
        if (scores[i] >= limit) {
            positions[r.count++] = i;
            r.sum += scores[i];
        }
    }
    return r;
}

int main(void) {
    const int32_t scores[] = {INT32_MAX,-1,INT32_MIN,0,INT32_MAX,-2,5,-1,1};
    const int ids[] = {30,10,50,20,40,60,70,80,90};
    const int32_t limit = -1;
    size_t batches = 0;
    for (size_t n = 0; n <= sizeof scores/sizeof scores[0]; ++n) {
        int32_t *column = n ? malloc(n*sizeof *column) : NULL;
        size_t *pos = n ? malloc(n*sizeof *pos) : NULL;
        if (n && (!column || !pos)) { free(column); free(pos); return 1; }
        for (size_t i = 0; i < n; ++i) column[i] = scores[i];
        const struct selection r = select_rows(column,n,limit,pos);
        /* Independent scalar reference checks count, original identity/order and sum. */
        size_t count = 0;
        int64_t sum = 0;
        int ok = r.count <= n && r.packed == (PACKED ? n/4 : 0);
        for (size_t i = 0; i < n; ++i) {
            if (scores[i] >= limit) {
                if (count >= r.count || pos[count] != i) ok = 0;
                ++count;
                sum += scores[i];
            }
        }
        if (count != r.count || sum != r.sum) ok = 0;
        if (ok) {
            printf("n=%zu ids:",n);
            for (size_t j = 0; j < r.count; ++j) printf(" %d",ids[pos[j]]);
            printf(" count=%zu sum=%" PRId64 "\n",r.count,r.sum);
        }
        free(column); free(pos);
        if (!ok) return 1;
        batches += r.packed;
    }
#ifdef REPORT_PATH
    printf("SIMD128 compiled=%d vector batches=%zu\n",PACKED,batches);
#else
    (void)batches;
#endif
    return 0;
}
