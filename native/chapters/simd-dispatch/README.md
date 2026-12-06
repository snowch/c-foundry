# Chapter 54: Target-specific SIMD and dispatch

Part 9: SIMD programming in C. Teaching baseline: C17.

Choose supported instructions without changing the selection contract. Then compile and execute the actual editable C arithmetic, comparisons and filtered reduction with Wasm SIMD128.

## Outcomes

- Distinguish compile-time target support and runtime feature checks.
- Compare an actual packed predicate and forced scalar route.
- Explain fixed versus scalable vector widths.
- Run and inspect genuine Wasm SIMD128 arithmetic, signed/unsigned masks, safe tails and widened filtered reduction, with a separate scalar reference.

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

Use this lesson editor for the Wasm SIMD128 profile. <strong>Copy to portable command workspace</strong> in Editor tools copies only your C source; that workspace uses Clang 8.0.1 and runs the scalar fallback, not this SIMD128 profile. Source export remains ordinary editable C. Console shows the engine decision, target and current module digest after a successful run. Before editing again, record the digest or choose <strong>Download compiled Wasm</strong> to save the exact module. This button is only available for the current successful SIMD128-target run. Use Recorded compiler instruction evidence below this editor for the REPORT_PATH builds; a digest identifies bytes, not a particular instruction or executed branch.

The AArch64 NEON path is compiled only for a NEON-enabled target; the Wasm path only for a SIMD-enabled Wasm module. This lesson selects the local Clang/LLD 22.1.8 WebAssembly compiler profile (wasm32-wasi, -msimd128, -O0; about 28 MB additional download on first use unless saved offline). The other inline lessons and the command workspace retain their original portable compiler. A browser engine must support the module feature before instantiation; the runner checks that separately and compiles your current C with the original portable profile if the engine lacks SIMD128. The target label and module SHA-256 in Console identify the new compilation, not the branch actually entered. SVE is scalable: the number of lanes is determined by the active vector length, and predication can handle a partial suffix. This example has no SVE or AVX execution, and its four-lane model cannot stand in for scalable hardware.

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

NEON compares four signed 32-bit lanes and stores the result lane flags; Wasm SIMD uses a bitmask instruction. Both translate lane bits exactly as the SSE2 example does, while the ordinary C fallback has no ISA-specific header. For the inline experiment, insert `#define REPORT_PATH 1` on the first line and run. REPORT_PATH reports target capability separately from actual packed-kernel entries. For prefixes zero through nine, a supported automatic path enters the packed kernel 8 times; the forced scalar path enters zero times. An unsupported target reports zero packed entries for both. Add `#define FORCE_PORTABLE 1` above the first line to force the scalar source branch; the positions must remain identical and both entry counts must become zero. Entry counts describe calls in this program, not measured instruction throughput.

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

## 54.4 Wasm SIMD128: vector addition and safe tails

Run genuine fixed-width Wasm SIMD: add four unsigned 32-bit values at a time, then finish any leftover elements.

Use this lesson editor for the Wasm SIMD128 profile. <strong>Copy to portable command workspace</strong> in Editor tools copies only your C source; that workspace uses Clang 8.0.1 and runs the scalar fallback, not this SIMD128 profile. Source export remains ordinary editable C. Console shows the engine decision, target and current module digest after a successful run. Before editing again, record the digest or choose <strong>Download compiled Wasm</strong> to save the exact module. This button is only available for the current successful SIMD128-target run. Use Recorded compiler instruction evidence below this editor for the REPORT_PATH builds; a digest identifies bytes, not a particular instruction or executed branch.

Before this lesson, try [the portable batch and tail model](https://snowch.github.io/c-foundry/#/chapter/simd-lanes/2). Wasm SIMD128 has 128 bits per vector value: four 32-bit lanes, eight 16-bit lanes or sixteen 8-bit lanes, depending on the instruction. In C, the Clang header `wasm_simd128.h` provides intrinsics (functions mapped by the compiler to particular operations). The current edited code compiles locally to a Wasm module with `-msimd128 -O0`; the engine support check chooses the target, not the source result. Unlike native SSE2/AVX or AArch64 NEON, Wasm is a virtual instruction set. SVE and RISC-V RVV can use scalable vector lengths, so do not infer their lane count from this example. The ordinary C fallback remains runnable when SIMD128 is unavailable. The first run may fetch about 28 MB of additional compiler files; saving the offline course includes these files. No server compiles your C.

### main.c

```c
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
```

**Predict before running:** Predict the first, fourth and seventh results. How many full vector groups fit across all lengths zero to nine, plus the offset test?

Output:

```text
n=0:
n=1: 1
n=2: 1 0
n=3: 1 0 10
n=4: 1 0 10 8
n=5: 1 0 10 8 6
n=6: 1 0 10 8 6 16
n=7: 1 0 10 8 6 16 0
n=8: 1 0 10 8 6 16 0 5
n=9: 1 0 10 8 6 16 0 5 9
offset: 6 8 10 12
```

The scalar helper computes an unsigned 32-bit sum using a wider unsigned intermediate. The vector kernel reads exactly four initialized elements from each input, adds corresponding lanes modulo 2^32, and stores all four results. Only enter the loop while n−i is at least four; the remaining elements use scalar addition. Each prefix has an exactly sized allocation including the zero case, which passes null pointers without dereferencing them. The aligned arrays at the end have a one-element offset to demonstrate that vector load/store does not require 16-byte alignment, only valid bytes. The original outputs include unsigned wrap at positions 0, 3 and 6.

**Watch for:** A Wasm vector integer add wraps modulo the lane width. Ordinary C signed overflow remains undefined; do not replace the unsigned domain with signed arithmetic. Unaligned does not mean out-of-bounds. Do not use a 16-byte load for a three-element tail. Browser timings include compiler and engine startup and are not physical CPU throughput.

**Check:** Why is there a separate scalar suffix after the full vector loop?

1. Wasm can add only positive values
2. A full vector load could read past a short input
3. Every vector is necessarily 256 bits

<details><summary>Answer</summary>

A full vector load could read past a short input. Only the complete group has four valid elements; the scalar loop reads and writes the remaining elements individually.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/4). Run the starter. Change the first 2 in b to 1 and predict the new n=9 line: 0 0 10 8 6 16 0 5 9. Add #define REPORT_PATH 1 on the first line; on the SIMD128 profile expect vector batches=9, on the portable profile 0. Add #define FORCE_PORTABLE 1 on a separate first line and verify the same edited values and zero vector batches. Restore the starter when finished.

**Extend the example:** Try replacing the vector addition intrinsic with wasm_i32x4_sub. On a supporting engine the reference comparison fails; recover the add. Record the original module digest before editing, then compare with the digest for the changed C. Download either exact successful module if you want to inspect it later. A changed hash alone does not prove specialized instructions; the recorded WABT instruction evidence and the runtime path count are separate checks.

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

## 54.5 Wasm SIMD128: signed and unsigned comparison masks

Interpret the same 32-bit patterns with signed and unsigned comparisons, and convert vector flags to an ordinary integer mask.

Use this lesson editor for the Wasm SIMD128 profile. <strong>Copy to portable command workspace</strong> in Editor tools copies only your C source; that workspace uses Clang 8.0.1 and runs the scalar fallback, not this SIMD128 profile. Source export remains ordinary editable C. Console shows the engine decision, target and current module digest after a successful run. Before editing again, record the digest or choose <strong>Download compiled Wasm</strong> to save the exact module. This button is only available for the current successful SIMD128-target run. Use Recorded compiler instruction evidence below this editor for the REPORT_PATH builds; a digest identifies bytes, not a particular instruction or executed branch.

This builds on [the fixed four-lane Wasm arithmetic example](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/4) and [the mask model](https://snowch.github.io/c-foundry/#/chapter/simd-memory/2). SIMD integer lanes are bit patterns; the comparison instruction determines signed or unsigned interpretation. A signed comparison at threshold −1 accepts −1 and values above it. Converting a negative signed 32-bit value to uint32_t gives its modulo-2^32 value, so the same 32-bit patterns can compare above 2147483648 in the unsigned domain. The intrinsics `wasm_i32x4_ge` and `wasm_u32x4_ge` produce all-one or zero lanes, and `wasm_i32x4_bitmask` extracts one sign bit per lane. That mask has four bits. Bit 0 represents the first lane, bit 3 the fourth; shifting by i maps local lane bits to the original row positions.

### main.c

```c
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
```

**Predict before running:** For n=4 predict both hexadecimal masks. Which bit is set for INT32_MIN in the unsigned interpretation?

Output:

```text
n=0 signed=0x000 unsigned=0x000
n=1 signed=0x000 unsigned=0x001
n=2 signed=0x002 unsigned=0x003
n=3 signed=0x006 unsigned=0x003
n=4 signed=0x00e unsigned=0x003
n=5 signed=0x00e unsigned=0x013
n=6 signed=0x02e unsigned=0x013
n=7 signed=0x02e unsigned=0x053
n=8 signed=0x0ae unsigned=0x053
n=9 signed=0x1ae unsigned=0x153
```

For n=4, the signed comparison accepts positions 1, 2 and 3 (0x00e). The unsigned comparison accepts positions 0 and 1 (0x003). Each full group shifts its local four-bit mask into the nine-position result; the scalar tail sets just the individual bits. The independent oracle enumerates positions directly from the original values instead of calling the mask function again. All lengths have exactly sized input, and the fixture has at most nine elements so shifts stay inside the unsigned type.

**Watch for:** Do not interpret the mask as a new array of IDs. It is a set of original positions. Never shift by a count equal to or larger than the integer type width; the accumulated bitset works only under this small fixture bound. Distinct signed and unsigned comparisons can produce different answers even for the same bits.

**Check:** The lowest bit of a four-lane comparison mask means what?

1. The first lane passed the chosen comparison
2. The first lane has value 1
3. The vector contains at least one negative value

<details><summary>Answer</summary>

The first lane passed the chosen comparison. The bitmask instruction extracts position-specific truth bits from the all-one or zero comparison lanes.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/5). Change signed_limit from -1 to 0; predict the n=9 signed mask 0x0ac while unsigned stays 0x153. Run again. Add #define REPORT_PATH 1 and verify vector batches=8 on the SIMD128 target, or 0 on a portable build. Add #define FORCE_PORTABLE 1 to force the scalar path and compare the edited masks.

**Extend the example:** Change unsigned_limit from UINT32_C(2147483648) to UINT32_MAX. Predict unsigned mask 0x102 for n=9, which selects exactly the two -1 patterns. Run to test both comparisons.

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

## 54.6 Wasm SIMD128: stable selection and widened reduction

Filter a copied score column using SIMD masks, keep the original row identity and sum selected values without 32-bit overflow.

Use this lesson editor for the Wasm SIMD128 profile. <strong>Copy to portable command workspace</strong> in Editor tools copies only your C source; that workspace uses Clang 8.0.1 and runs the scalar fallback, not this SIMD128 profile. Source export remains ordinary editable C. Console shows the engine decision, target and current module digest after a successful run. Before editing again, record the digest or choose <strong>Download compiled Wasm</strong> to save the exact module. This button is only available for the current successful SIMD128-target run. Use Recorded compiler instruction evidence below this editor for the REPORT_PATH builds; a digest identifies bytes, not a particular instruction or executed branch.

Continue from [signed comparison masks](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/5), [stable IDs and reduction](https://snowch.github.io/c-foundry/#/chapter/simd-selection/2) and [wider accumulators](https://snowch.github.io/c-foundry/#/chapter/simd-reductions/1). The example represents a bounded copied column, not a second database implementation. The [Advanced TinyDB query chapter](https://snowch.github.io/c-foundry/#/chapter/richer-queries) subsequently builds on the learner-owned column snapshot. For a four-element group, the comparison mask selects scores; walking the bits in ascending order appends the original positions. A bitwise AND keeps passing score bits and turns rejected lanes into zero. Before summing, sign-extend four 32-bit lanes into two pairs of signed 64-bit lanes, then add the pairs and extract the two partial sums. Here at most nine signed 32-bit scores are included, so every intermediate and total fits int64_t. A 32-bit lane sum could wrap and silently corrupt the result. The tail checks remaining elements one by one.

### main.c

```c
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
```

**Predict before running:** Predict n=4 IDs and sum. What happens to the total at n=5 when the second INT32_MAX is included?

Output:

```text
n=0 ids: count=0 sum=0
n=1 ids: 30 count=1 sum=2147483647
n=2 ids: 30 10 count=2 sum=2147483646
n=3 ids: 30 10 count=2 sum=2147483646
n=4 ids: 30 10 20 count=3 sum=2147483646
n=5 ids: 30 10 20 40 count=4 sum=4294967293
n=6 ids: 30 10 20 40 count=4 sum=4294967293
n=7 ids: 30 10 20 40 70 count=5 sum=4294967298
n=8 ids: 30 10 20 40 70 80 count=6 sum=4294967297
n=9 ids: 30 10 20 40 70 80 90 count=7 sum=4294967298
```

The first four scores are INT32_MAX, -1, INT32_MIN and 0. At limit −1 positions 0, 1 and 3 pass, but position 2 does not. Their sum is 2147483646. The next group adds the second maximum score, 5 and −1, so the n=8 sum is beyond INT32_MAX. The ID array is not ordered by value; output order follows original row position. The scalar reference independently enumerates the selected positions and total and checks exact count, order, and sum before display. The dynamic allocation has only n scores and n output positions. The zero case allocates nothing.

**Watch for:** A partial group must not trigger a full load. A 32-bit integer accumulator is insufficient for the bounded fixture, and an arbitrary large column would need an explicitly checked wider bound or overflow policy. This is target-specific predicate-and-reduction practice, not evidence that a database query has already been vectorized. Only the actual guarded Wasm branch executes those instructions.

**Check:** Why widen each selected score before rather than after adding lanes?

1. To preserve the correct sum before a narrow sum can wrap
2. To increase the number of 32-bit positions to eight
3. To sort the IDs

<details><summary>Answer</summary>

To preserve the correct sum before a narrow sum can wrap. Widening after a narrow overflow loses information; the widened partial sums and bounded final sum are representable.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/6). Change limit from -1 to 0. Predict n=9: ids 30 20 40 70 90, count 5, sum 4294967300. Run, then add #define REPORT_PATH 1 to see the path count (8 on a supported target, 0 on portable). Add #define FORCE_PORTABLE 1 and verify the same IDs, count and sum. A changed result or nonzero forced-path count is a failed check.

**Extend the example:** Transfer into the same learner-owned TinyDB column snapshot using the Advanced TinyDB query chapter after its prerequisites. Keep row positions, count and checked aggregate as part of the contract. Do not replace the existing learner project with this bounded fixture. Compare a deliberately empty selection (limit INT32_MAX and all scores below it) and an all-selected case; check position order independently.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: preprocessing (included in the explanation above) — Find inclusion, conditional compilation, and macro replacement rules.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: preprocessing](https://en.cppreference.com/w/c/preprocessor.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/simd-dispatch-6.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-dispatch-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Compare scalar and supported target paths with a complete output oracle.

1. Run the guarded native-path examples and inspect the target/path distinction.
2. Use this same lesson editor, not the portable command workspace. Run the Wasm SIMD128 arithmetic, signed/unsigned mask and selection/reduction examples with REPORT_PATH. Force the scalar source branch and check identical outputs. Record the current module digest or download the compiled module before changing the draft.
3. In the final example change limit to 0 and compare every prefix, then try an empty and all-selected column.

### Check your work

- Scalar and selected path agree in every row position, count and exact widened sum.
- On the qualifying Wasm target the vector path runs for full groups; the portable outcome is explicitly distinguished.
- No read or write crosses the exact-sized allocations. No speed or hardware observation is inferred from a model, compiler flag or browser timing.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=simd-dispatch-6
```

Chapter workspace command: `make chapter CHAPTER=simd-dispatch`.

Generated from dist/part10.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/simd-dispatch
