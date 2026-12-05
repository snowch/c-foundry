# Chapter 54: Target-specific SIMD and dispatch

Part 9: SIMD programming in C. Teaching baseline: C17.

Choose supported instructions without changing the selection contract.

## Outcomes

- Distinguish compile-time target support and runtime feature checks.
- Compare an actual packed predicate and forced scalar route.
- Explain fixed versus scalable vector widths.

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

The AArch64 NEON path is compiled only for a NEON-enabled target; the Wasm path only for a SIMD-enabled Wasm module. A host must support the module feature before instantiation; a scalar module is a separate fallback when SIMD is unavailable. SVE is scalable: the number of lanes is determined by the active vector length, and predication can handle a partial suffix. This example has no SVE or AVX execution, and its four-lane model cannot stand in for scalable hardware. Optional qualified AArch64 experiment on external Linux: choose [Read the standalone guide](https://snowch.github.io/c-foundry/assets/qualified-execution-guide.txt) (no guest; readable after saving the offline course). While online, open [Browser Linux](https://snowch.github.io/c-foundry/#/linux) only to choose Download course source bundle (optional); do not start the guest. On the external computer, extract with `tar -xzf c-foundry-browser.tar.gz` and read `c-foundry/docs/qualified-execution.md`. To edit here first, use Edit a course file in this browser and Download edited file, not Run edited source in Linux; browser Back returns to this lesson. The guide uses actual separately built NEON/SVE kernels in external QEMU, not the i586 guest; predict six selections at limit zero, then edit the first score from -7 to 0 and check seven. SVE runs with 4, 8, 12, 16, 32 and 64 int32 lanes and a live-tail predicate. No physical performance inference.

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

## Build it yourself

Compare scalar and supported target paths with a complete output oracle.

1. Run the portable result in the browser.
2. Build the native examples with the documented target guards and print the observed path.
3. Change limit to 81 and compare all prefix lengths.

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
