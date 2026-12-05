# Chapter 54: Target-specific SIMD and dispatch

Part 9: SIMD programming in C. Teaching baseline: C17.

Choose supported instructions without changing the selection contract.

## Outcomes

- Distinguish compile-time target support and runtime feature checks.
- Compare an actual packed predicate and forced scalar route.
- Explain fixed versus scalable vector widths.
- Distinguish AVX512F masks and separate AVX-512 subsets.
- Compare actual SVE and Wasm compilation with native capability and the scalar result.

## 54.1 A guarded x86-64 SSE2 predicate

An intrinsic is implementation-specific, so keep the portable C predicate available.

On the guarded GCC/Clang x86-64 target, SSE2 is a baseline feature. The complete four-element input is copied into a vector object with memcpy, avoiding a stricter alignment assumption. Compare signed int32 lanes using greater-than or equality, then extract the four sign bits. The scalar path is also executed for every prefix. AVX2 has eight int32 lanes in a 256-bit vector but is not a baseline x86-64 feature: an AVX2 implementation needs an independently compiled target function and runtime support detection including OS vector-state support; this example never executes AVX2.

### Native path observation

Use the guest compiler target, then build both paths with actual diagnostics. The guest is emulated, not a measurement of a physical CPU. Compare capability with packed-auto and packed-forced counts. A supported capability alone does not prove the packed function was entered.

```text
cc -dumpmachine
d=$(mktemp -d)
cc -std=c17 -O2 -DREPORT_PATH native/examples/simd-dispatch-1.c -o "$d/auto"
"$d/auto"
cc -std=c17 -O2 -DREPORT_PATH -DFORCE_PORTABLE native/examples/simd-dispatch-1.c -o "$d/scalar"
"$d/scalar"
```

### main.c

```c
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
```

**Predict before running:** Predict the complete n=9 index list.

Output:

```text
n=0:
n=1: 0
n=2: 0
n=3: 0 2
n=4: 0 2
n=5: 0 2 4
n=6: 0 2 4 5
n=7: 0 2 4 5
n=8: 0 2 4 5 7
n=9: 0 2 4 5 7 8
```

The packed comparison yields all-one or all-zero lanes; extracting their sign bits produces a mask. For every count zero through nine, both implementations must produce the same original positions. The independent expected listing checks every emitted position. REPORT_PATH reports target capability separately from actual packed-kernel entries. For prefixes zero through nine, a supported automatic path enters the packed kernel 8 times; the forced scalar path enters zero times. An unsupported target reports zero packed entries for both. Entry counts describe calls in this program, not measured instruction throughput.

**Watch for:** Never globally enable AVX2 in a binary intended to run on baseline machines, and do not load a full vector from a short tail. The inline browser compiler can choose the scalar preprocessor path.

**Check:** Why does this code guard the SSE2 header and function?

1. To make all targets x86-64
2. To use a portable path on other targets
3. To ignore the tail

<details><summary>Answer</summary>

To use a portable path on other targets. Only the explicitly supported target builds and uses the SSE2 branch.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/1). Change limit to 81; predict n=9: 0 2 4 7.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: preprocessing (included in the explanation above) — Find inclusion, conditional compilation, and macro replacement rules.
- [Read memcpy(3)](../../manuals/memcpy.3.txt) (included) — Check byte counts, valid object ranges, and the non-overlap requirement.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: preprocessing](https://en.cppreference.com/w/c/preprocessor.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/simd-dispatch-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-dispatch-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 54.2 NEON, Wasm SIMD and scalable vectors

The same predicate can use different instruction families, but only when the compilation and execution environment support them.

The AArch64 NEON path is compiled only for a NEON-enabled target; the Wasm path only for a SIMD-enabled Wasm module. A host must support the module feature before instantiation; a scalar module is a separate fallback when SIMD is unavailable. SVE is scalable: the number of lanes is determined by the active vector length, and predication can handle a partial suffix. This example has no SVE or AVX execution, and its four-lane model cannot stand in for scalable hardware.

### Observe the compiled target and portable path

These commands run the actual guest compiler target. A displayed scalar route does not demonstrate NEON or Wasm SIMD execution; those need the appropriate supported compiler and execution environment. Compare capability with packed-auto and packed-forced counts. A supported capability alone does not prove the packed function was entered.

```text
cc -dumpmachine
d=$(mktemp -d)
cc -std=c17 -O2 -DREPORT_PATH native/examples/simd-dispatch-2.c -o "$d/auto"
"$d/auto"
cc -std=c17 -O2 -DREPORT_PATH -DFORCE_PORTABLE native/examples/simd-dispatch-2.c -o "$d/scalar"
"$d/scalar"
```

### main.c

```c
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
```

**Predict before running:** Predict whether the equality at index 8 changes when switching instruction families.

Output:

```text
n=0:
n=1: 0
n=2: 0
n=3: 0 2
n=4: 0 2
n=5: 0 2 4
n=6: 0 2 4 5
n=7: 0 2 4 5
n=8: 0 2 4 5 7
n=9: 0 2 4 5 7 8
```

NEON compares four signed 32-bit lanes and stores the result lane flags; Wasm SIMD uses a bitmask instruction. Both translate lane bits exactly as the SSE2 example does, while the ordinary C fallback has no ISA-specific header. REPORT_PATH reports target capability separately from actual packed-kernel entries. For prefixes zero through nine, a supported automatic path enters the packed kernel 8 times; the forced scalar path enters zero times. An unsupported target reports zero packed entries for both. Entry counts describe calls in this program, not measured instruction throughput.

**Watch for:** A compile-time macro says what the compilation target permits; it is not a general runtime CPU feature probe. Do not run a target-specific module on an unsupported engine or infer physical measurements from an emulator.

**Check:** What is different about SVE?

1. It always has four lanes
2. Its active vector length is scalable
3. It changes the predicate to strict greater-than

<details><summary>Answer</summary>

Its active vector length is scalable. Scalable vectors do not fix the number of int32 lanes at four.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/2). Change limit to 81. Predict the same n=9: 0 2 4 7 on every supported path.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: preprocessing (included in the explanation above) — Find inclusion, conditional compilation, and macro replacement rules.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: preprocessing](https://en.cppreference.com/w/c/preprocessor.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/simd-dispatch-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-dispatch-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 54.3 Optional AVX2 runtime dispatch

An optional x86 feature must be detected before entering its specialized function.

GCC and Clang on x86-64 can compile an individually targeted AVX2 function. Keep the rest of the program at the baseline target. The compiler CPU-support builtin checks AVX2 availability on the running environment, including operating-system vector-state support. Only a true result permits the specialized call. A separate forced portable build omits the target function entirely. Eight int32 lanes fit in a 256-bit vector; only complete groups enter the function.

### Check actual optional feature dispatch

Build at the default target, then inspect both the automatically selected and forced portable routes. An emulated guest may report unavailable despite a host supporting AVX2. Do not add -mavx2 globally. Compare capability with packed-auto and packed-forced counts. A supported capability alone does not prove the packed function was entered.

```text
cc -dumpmachine
d=$(mktemp -d)
cc -std=c17 -O2 -DREPORT_PATH native/examples/simd-dispatch-3.c -o "$d/auto"
"$d/auto"
cc -std=c17 -O2 -DREPORT_PATH -DFORCE_PORTABLE native/examples/simd-dispatch-3.c -o "$d/scalar"
"$d/scalar"
```

### main.c

```c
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
```

**Predict before running:** Predict the full list for n=8 and n=9 before running.

Output:

```text
n=0:
n=1: 0
n=2: 0
n=3: 0 2
n=4: 0 2
n=5: 0 2 4
n=6: 0 2 4 5
n=7: 0 2 4 5
n=8: 0 2 4 5 7
n=9: 0 2 4 5 7 8
```

For n=9, one eight-element group and one scalar tail fit. The selected positions must match the independent literal result whether the specialized branch runs or not. For n below eight, no specialized call is needed. The ordinary reference is exercised on every prefix. REPORT_PATH reports target capability separately from actual packed-kernel entries. For prefixes zero through nine, a supported automatic path enters the packed kernel 2 times; the forced scalar path enters zero times. An unsupported target reports zero packed entries for both. Entry counts describe calls in this program, not measured instruction throughput.

**Watch for:** Do not compile the entire program with -mavx2 or assume it is safe merely because the compiler accepted an intrinsic. The target attribute and the runtime gate serve different roles. A compiler or platform outside this guard uses the scalar fallback.

**Check:** When may the AVX2 function be called?

1. Whenever the header compiles
2. Only for a complete group after runtime support was detected
3. For every partial tail

<details><summary>Answer</summary>

Only for a complete group after runtime support was detected. The runtime gate and the full-width bound are both necessary.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/3). Change limit to 81; compare all prefix outputs and predict n=9: 0 2 4 7.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: preprocessing (included in the explanation above) — Find inclusion, conditional compilation, and macro replacement rules.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: preprocessing](https://en.cppreference.com/w/c/preprocessor.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

**Use the documentation (optional):** Does a conditional compilation directive prove an optional instruction can run on the current machine?

<details><summary>Compare your answer</summary>

No. Target compilation and runtime feature availability are separate contracts.

</details>

Native source: `native/examples/simd-dispatch-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-dispatch-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 54.4 AVX512F masked-tail runtime dispatch

An AVX512F masked load can select live lanes of a bounded suffix, when the running CPU and OS support the optional feature.

SSE2 has 128-bit packed integer instructions; AVX introduced 256-bit floating-point vectors, while AVX2 adds 256-bit integer operations. AVX512F includes 512-bit int32 operations and mask registers, but does not imply BW (byte/word), VL (128/256-bit encodings) or VPOPCNTDQ (vector population count). Compile only the specialized x86-64 GCC/Clang function with target("avx512f"). The baseline program checks the runtime capability (including OS vector state) before dispatch. In the fallback, an ordinary C loop checks each initialized element. The wide function masks both the load and comparison: zero-filled inactive lanes would otherwise satisfy a nonnegative predicate. It handles up to sixteen lanes at once, including tails.

### Native optional dispatch and forced fallback

Compile at the baseline target. REPORT_PATH distinguishes capability and actual entries. An unsupported target must report zero entries and still satisfy the same output. Do not add a global optional ISA flag.

```text
d=$(mktemp -d)
cc -std=c17 -O2 -DREPORT_PATH native/examples/simd-dispatch-4.c -o "$d/auto"
"$d/auto"
cc -std=c17 -O2 -DREPORT_PATH -DFORCE_PORTABLE native/examples/simd-dispatch-4.c -o "$d/scalar"
"$d/scalar"
```

### main.c

```c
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
```

**Predict before running:** Predict n=17 positions for threshold zero. Which tail lane is live? Predict the original index of that lane.

Output:

```text
n=0:
n=1:
n=2: 1
n=3: 1 2
n=4: 1 2
n=5: 1 2
n=6: 1 2 5
n=7: 1 2 5 6
n=8: 1 2 5 6
n=9: 1 2 5 6 8
n=10: 1 2 5 6 8
n=11: 1 2 5 6 8 10
n=12: 1 2 5 6 8 10 11
n=13: 1 2 5 6 8 10 11
n=14: 1 2 5 6 8 10 11 13
n=15: 1 2 5 6 8 10 11 13
n=16: 1 2 5 6 8 10 11 13 15
n=17: 1 2 5 6 8 10 11 13 15 16
```

For all prefix lengths from zero through seventeen the example allocates exactly n input and output elements, uses NULL for zero, and compares every selected original position. At n=17, there is one sixteen-lane batch and a one-lane masked suffix. With REPORT_PATH, a supported automatic path enters the wide function 18 times across the 17 nonempty prefixes; forced scalar always enters zero times. A separate literal result oracle checks both paths, including negative values and the equal zero threshold.

**Watch for:** Do not enable -mavx512f globally or call wide_mask for n=0. Mask capability is not measured speed, and neither the cross compiler listing nor an unsupported guest proves execution. The inline browser runs an ordinary C fallback unless a specifically guarded supported target exists.

**Check:** What two operations must respect the live mask?

1. The load and the comparison
2. The load only
3. The print only

<details><summary>Answer</summary>

The load and the comparison. The load must not read beyond the initialized input, and the comparison must not select masked-off zeros as rows.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/4). Change limit to 1. Predict n=17: 2 5 8 10 13 16. Compare complete prefixes in both paths and record the diagnostics.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: preprocessing (included in the explanation above) — Find inclusion, conditional compilation, and macro replacement rules.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: preprocessing](https://en.cppreference.com/w/c/preprocessor.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/simd-dispatch-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-dispatch-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 54.5 Scalable SVE and Wasm compiler evidence

NEON and Wasm SIMD use fixed-width vectors; SVE chooses a scalable vector length at execution. Test the compiler target separately from the runtime.

NEON on AArch64 has fixed 128-bit vectors, as does Wasm SIMD. The optional SVE kernel instead uses svcntw() to discover active 32-bit lanes, svwhilelt_b32 to mark live positions and a predicated load and comparison followed by svcntp_b32. The Wasm path uses a fixed four-element full load and scalar suffix. With neither compile-time feature the ordinary C loop runs. LISTING_ONLY builds just the kernel for cross evidence. On supported native AArch64 Linux the isolated SVE-targeted object is linked with a baseline DRIVER_ONLY driver that checks OS HWCAP_SVE and reports active vector bytes before calling it. Never enable SVE globally in a baseline binary.

### Read compiled target instructions, not just feature names

The Clang 19.1.7 cross invocation for AArch64 produces cntw, whilelo, ld1w, cmpge and cntp; the separate wasm32 invocation produces v128.load, i32x4.gt_s and i32x4.bitmask. These are extracts from the actual complete listings. The Wasm compiler implements signed >= 0 as signed > -1. Neither listing was linked or executed for this record. The actual browser inline compiler may still produce a scalar module even if the engine supports SIMD.

```text
SVE (AArch64)
cntw x10
whilelo p0.s, x9, x1
ld1w { z0.s }, p0/z, [x0, x9, lsl #2]
cmpge p1.s, p0/z, z0.s, #0
cntp x11, p0, p1.s

Wasm SIMD
v128.load 0:p2align=0
v128.const -1, -1, -1, -1
i32x4.gt_s
i32x4.bitmask
```

### Capability matrix and cross-target compilation

Use the script to compile the actual source for SVE and Wasm SIMD, independently of the scalar result. A compatible native AArch64 Linux compiler/driver may also run the guarded path; absence is an explicit skip. The recorded Wasm and SVE listings are not evidence of physical execution.

```text
python3 tools/check_compiler_simd_depth.py --compiler cc --cross-compiler clang
```

### main.c

```c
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
```

**Predict before running:** At n=5 how many nonnegative values exist? With the minimum 128-bit SVE vector (four int32 lanes), which index needs the next predicated group?

Output:

```text
n=0 count=0
n=1 count=0
n=2 count=1
n=3 count=2
n=4 count=2
n=5 count=2
n=6 count=3
n=7 count=4
n=8 count=4
n=9 count=5
```

The independent expected counts for prefixes 0 through 9 follow selected positions 1,2,5,6,8. The kernel handles zero without accessing memory. SVE uses no assumed four-lane width; its predication also protects a short tail. The Wasm full-width loop checks n-i >= 4 before loading and handles the suffix separately. A native x86 Linux VM may supply AVX512F but cannot execute SVE; a cross listing is evidence only. A Wasm engine feature probe is different from whether the C compiler emits SIMD or a module actually instantiates. On native SVE the four additional exact-sized arrays cross the active lane count (VL-1, VL, VL+1, twice VL+3), so even a wide active VL is tested across multiple vectors. These extra results appear only in the guarded native driver.

**Watch for:** Do not run a target-specific module on an engine that cannot validate it, or call SVE without OS support. The actual inline runner and emulated Browser Linux guest are not physical CPU performance evidence.

**Check:** If the active SVE length changes, what must stay invariant?

1. Four lanes per loop
2. The selected count for the same input
3. The number of machine instructions

<details><summary>Answer</summary>

The selected count for the same input. The C selection contract is independent of vector width; predication and the loop preserve the logical range.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/5). Change the first -1 to 0 and predict counts 0,1,2,3,3,3,4,5,5,6. Run the scalar example; reproduce both compile-only listings and record any explicitly skipped native capability.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: preprocessing (included in the explanation above) — Find inclusion, conditional compilation, and macro replacement rules.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: preprocessing](https://en.cppreference.com/w/c/preprocessor.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/simd-dispatch-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-dispatch-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Compare scalar and supported target paths with a complete output oracle.

1. Run the portable result in the browser.
2. Build the native examples with the documented target guards and print the observed path.
3. Change limit to 81 and compare all prefix lengths.
4. Compare AVX512F automatic and forced portable paths at every prefix 0 through 17.
5. Reproduce the recorded SVE and Wasm compile-only listings if supported; explicitly label any native execution and skip.

### Check your work

- Scalar and selected path agree element by element.
- Unsupported targets use the fallback, not an unsupported instruction.
- No speed or hardware observation is inferred from a model or compile flag.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=simd-dispatch-3
```

Chapter workspace command: `make chapter CHAPTER=simd-dispatch`.

Generated from dist/part10.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/simd-dispatch
