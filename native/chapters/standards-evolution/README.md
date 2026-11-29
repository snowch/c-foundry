# Chapter 31: How C has evolved

Part 7: Writing portable C. Teaching baseline: C17.

Choose the C revision required by a project, then check actual facilities provided by the selected compiler and libraries. A mode flag selects language rules; an extension is outside the selected standard; some facilities are optional or not yet implemented. A compile/link/run probe checks a specific program, not blanket conformance. The course defaults to C17; newer-mode experiments are separate.

## Outcomes

- Identify major standard revisions and their practical additions.
- Separate standard facilities from extensions.
- Build feature probes in multiple language modes.

## 31.1 C89/C90, C99, C11, C17, and C23

C revisions define language and library rules; implementations may also provide extensions. C17 is this course’s default baseline.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

C89/C90 established standardized C. C99 added for-loop declarations and fixed-width integer interfaces (exact-width typedefs exist only when supported). C11 introduced alignment and atomic facilities, some optional. C17 primarily corrected defects. C23 adds nullptr, typeof, constexpr objects and inferred auto declarations. A revision label does not prove all facilities work. __STDC_VERSION__, if defined, is the claimed revision macro for the selected mode; actual implementation requires a specific probe.

### main.c

```c
#include <stdio.h>
#ifdef __STDC_VERSION__
#define REVISION __STDC_VERSION__
#else
#define REVISION 0L
#endif
int main(void) {
  printf("revision=%ld C17_or_later=%d C11_or_later=%d\n",
         (long)REVISION,REVISION>=201710L,REVISION>=201112L);
  return 0;
}
```

**Predict before running:** Which macro threshold comparisons should be true in the C17 runner?

Output:

```text
revision=201710 C17_or_later=1 C11_or_later=1
```

The default inline runner selects C17 and reports revision 201710. Both threshold comparisons are true. These are macro comparisons, not tests of named facilities. The independent standards matrix shows actual compile, link and run outcomes.

**Examples of revision additions, not compiler guarantees**

| Revision | Example facility |
| --- | --- |
| C90 | Standardized baseline |
| C99 | for (int i=0; ...) |
| C11 | _Alignas and atomic_int |
| C17 | Defect corrections |
| C23 | nullptr, typeof_unqual, constexpr, auto inference |

**Watch for:** Compiler release dates and language-mode macros are not a complete conformance certificate.

**Check:** What determines the selected language mode?

1. The compiler invocation and supported mode
2. The file extension alone

<details><summary>Answer</summary>

The compiler invocation and supported mode. A .c file can be compiled under several revisions and extension policies.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/standards-evolution/1). Run the starter. In Browser Linux, start it and wait for Linux is ready; from ~/work/c-foundry run make standards-matrix. For each compiler actually present, record its version, requested standard, actual flag, baseline compile/link/run and reported revision, then named facility results. Compare one facility in two modes; an accepted baseline flag is not proof of that facility.

**Extend the example:** Compare the actual matrix’s C90, C99, C11, C17 and available C23/C2x modes. Keep the diagnostics and distinguish a failed compile from failed link or execution; do not claim support from a version alone.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: language history (included in the explanation above) — Separate C17 facilities from later additions and compiler extensions.
- Course notes: C dialect options (included in the explanation above) — Check -std modes and distinguish standard language facilities from GNU extensions.

**Optional further reading (internet required):**

- [C reference: language history](https://en.cppreference.com/w/c/language/history.html)
- [GCC manual: C dialect options](https://gcc.gnu.org/onlinedocs/gcc/C-Dialect-Options.html)

Native source: `native/examples/standards-evolution-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=standards-evolution-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 31.2 Language standards versus compiler extensions

Compiler extensions can be useful when isolated behind a checked interface, but they are not portable language guarantees.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

The source defaults FORCE_PORTABLE=1 to select uint64_t, an exact-width type available on the course targets. With FORCE_PORTABLE=0, the preprocessor checks GNU-compatible and __SIZEOF_INT128__ macros before the guarded __int128 and __extension__ declarations; these macros do not establish compiler identity or every extension operation. Storage bits are sizeof(Wide)×CHAR_BIT. The separate range check confirms the needed UINT64_MAX conversion, not all arithmetic. A real extension-dependent project needs an actual facility probe or explicit target requirement and a checked fallback.

### main.c

```c
#include <limits.h>
#include <stdint.h>
#include <stdio.h>

#define FORCE_PORTABLE 1
#if !FORCE_PORTABLE && defined(__GNUC__) && defined(__SIZEOF_INT128__)
__extension__ typedef unsigned __int128 Wide;
#define BRANCH "extension"
#else
typedef uint64_t Wide;
#define BRANCH "uint64_fallback"
#endif

int main(void) {
  size_t threshold=64,storage_bits=sizeof(Wide)*CHAR_BIT;
  Wide maximum=UINT64_MAX;
  printf("branch=%s storage_bits=%zu threshold=%zu pass=%d preserves_uint64=%d\n",
         BRANCH,storage_bits,threshold,storage_bits>=threshold,maximum==UINT64_MAX);
  return 0;
}
```

**Predict before running:** Which named branch does the default forced-portable configuration select?

Output:

```text
branch=uint64_fallback storage_bits=64 threshold=64 pass=1 preserves_uint64=1
```

The conservative default forces the 64-bit uint64_t fallback. The named branch and storage width are observable, not inferred from compiler identity. Enabling the optional extension branch may select a different width on the chosen host.

**Watch for:** Defining a compiler-family macro does not guarantee every extension or target-specific type.

**Check:** Where should extension assumptions be isolated?

1. Every call site without checks
2. A guarded interface with a documented fallback or requirement

<details><summary>Answer</summary>

A guarded interface with a documented fallback or requirement. Centralizing the dependency makes supported targets and failures reviewable.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/standards-evolution/2). Change threshold=64 to threshold=128. Predict fallback pass=0. Restore the threshold; change FORCE_PORTABLE from 1 to 0 and observe actual branch and width. Then set threshold=128 in that configuration: only a width at least128 reports pass=1. Expand Browser Linux and source files below the example, choose Open Browser Linux, start it and wait for Linux is ready. In the source editor select native/examples/standards-evolution-2/main.c, repeat the edits and choose Run edited source in Linux. Compare the actual branch and width; do not assume every host selects extension.

**Extend the example:** Reset to FORCE_PORTABLE=1. The fallback preserves UINT64_MAX but cannot supply an unstated wider arithmetic contract. Use an exact compile/link/run probe for any additional required extension facility before making it a target requirement.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: language history (included in the explanation above) — Separate C17 facilities from later additions and compiler extensions.
- Course notes: C dialect options (included in the explanation above) — Check -std modes and distinguish standard language facilities from GNU extensions.

**Optional further reading (internet required):**

- [C reference: language history](https://en.cppreference.com/w/c/language/history.html)
- [GCC manual: C dialect options](https://gcc.gnu.org/onlinedocs/gcc/C-Dialect-Options.html)

Native source: `native/examples/standards-evolution-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=standards-evolution-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 31.3 Choosing a baseline and checking feature support

Feature detection should test the facility you need. A standard-version test alone cannot account for partial implementations or optional APIs.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

This checks whether the claimed macro is at least 202311L; a provisional older C2x macro can coexist with implemented C23 features. Neither branch uses a C23 feature. An actual probe compiles a small source using the exact facility, then links and runs it where relevant. The standards-matrix command reports these stages and diagnostics separately; unsupported optional features do not imply the entire compiler is unusable. A fallback must preserve the actual needed contract.

### Select a facility using evidence from the actual toolchain

A supported language mode and an available library API are separate checks.

Start with a required facility and the chosen C language baseline. Compile and, where necessary, link a small probe against the actual compiler and libraries. If supported, use the documented feature path. Otherwise select a tested fallback or report an unsupported target. A compiler name or revision macro alone is not sufficient evidence.

### main.c

```c
#include <stdio.h>
#ifdef __STDC_VERSION__
#define REVISION __STDC_VERSION__
#else
#define REVISION 0L
#endif
int main(void) {
  printf("revision=%ld branch=%s\n",(long)REVISION,
         REVISION>=202311L?"revision_at_least_202311":"revision_below_202311");
  return 0;
}
```

**Predict before running:** Does the macro branch itself compile or link any C23 facility?

Output:

```text
revision=201710 branch=revision_below_202311
```

The C17 runner prints revision 201710 and below-202311 branch. This does not compile a newer facility. The separate standards-matrix uses actual source probes such as typeof_unqual and uint64_t and distinguishes compile, link, run and diagnostics.

**Watch for:** Do not use an unchecked newer feature merely because a compiler accepts the language-mode flag.

**Check:** What is stronger evidence of a needed facility?

1. A compile/link probe of that actual facility
2. The compiler executable’s filename

<details><summary>Answer</summary>

A compile/link probe of that actual facility. Language and library support can vary independently.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/standards-evolution/3). Run the starter, then run make standards-matrix in Browser Linux. Choose typeof_unqual under C17 and the available C23/C2x mode. Compare the actual compile/link/run stages and diagnostic from an unsupported configuration; do not infer support from a flag or macro alone.

**Extend the example:** Use the explicit PROBES dictionary in tools/standards.py as positive and negative source templates. Record one working facility and one rejected mode/facility combination; preserve the diagnostic. A build may define a capability macro only after the relevant probe succeeds, with a separately tested fallback.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: language history (included in the explanation above) — Separate C17 facilities from later additions and compiler extensions.
- Course notes: C dialect options (included in the explanation above) — Check -std modes and distinguish standard language facilities from GNU extensions.

**Optional further reading (internet required):**

- [C reference: language history](https://en.cppreference.com/w/c/language/history.html)
- [GCC manual: C dialect options](https://gcc.gnu.org/onlinedocs/gcc/C-Dialect-Options.html)

**Use the documentation (optional):** Does selecting a newer -std mode prove that every facility from that C revision is implemented?

<details><summary>Compare your answer</summary>

No. Check the compiler’s documented mode and probe the exact language/library facility needed. A revision macro or an accepted flag is not complete conformance evidence.

</details>

Native source: `native/examples/standards-evolution-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=standards-evolution-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Record actual compiler mode and facility probe evidence separately.

1. Choose Open Browser Linux below and run make standards-matrix from the course root. Record compiler version, requested mode, selected flag, baseline revision macro, and facility compile/link/run statuses for each compiler present. A rejected optional feature is a valid observation.
2. Read the source templates using cat tools/standards.py in the terminal. Compare uint64_t or for-init and typeof_unqual under C17 and the available C23/C2x mode; preserve actual diagnostics.
3. Keep a capability configuration only for a facility that passed the applicable compile/link/run probe; separately test the forced fallback in lesson 2. Do not imply overall conformance from mode acceptance.

### Check your work

- Separate compiler identity, flag, macro, specific facility, compile, link and runtime result.
- Report unavailable optional modes/features and actual diagnostics rather than inventing support.

Audit command (checks the documented portable target, not every extension):

```sh
make standards-matrix
```

Chapter workspace command: `make chapter CHAPTER=standards-evolution`.

Generated from dist/part7.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/standards-evolution
