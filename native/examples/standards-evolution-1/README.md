# C89/C90, C99, C11, C17, and C23

Complete Linux example, ready to edit and run in the browser terminal.

## 31.1 C89/C90, C99, C11, C17, and C23

C revisions define language and library rules; implementations may also provide extensions. C17 is this course’s default baseline.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

C89/C90 established standardized C. C99 added for-loop declarations and fixed-width integer interfaces (exact-width typedefs exist only when supported). C11 introduced alignment and atomic facilities, some optional. C17 primarily corrected defects. C23 adds nullptr, typeof, constexpr objects and inferred auto declarations. A revision label does not prove all facilities work. __STDC_VERSION__, if defined, is the claimed revision macro for the selected mode; actual implementation requires a specific probe. Open [printf(3), STANDARDS](https://snowch.github.io/c-foundry/#/manual/printf.3/STANDARDS) and [HISTORY](https://snowch.github.io/c-foundry/#/manual/printf.3/HISTORY). The former lists the current specification families, the latter describes earlier versions. Although the bundled STANDARDS list says C11 for printf and snprintf, HISTORY records printf in C89 and snprintf in C99. Both remain ISO C facilities in our C17 baseline. The HISTORY entry for snprintf describes a disagreement between SUSv2 and C99 for size zero; the C99 contract permits a null destination with size zero and returns the would-have-written character count, excluding the terminating null. Later POSIX aligned with C99. Choose the current C17 contract, not the oldest behavior in HISTORY.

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

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/standards-evolution/1). Run the starter. In Browser Linux, start it and wait for Linux is ready; from ~/work/c-foundry run make standards-matrix. For each compiler actually present, record its version, requested standard, actual flag, baseline compile/link/run and reported revision, then named facility results. Compare one facility in two modes; an accepted baseline flag is not proof of that facility. Before the matrix, find printf and snprintf in both manual sections and name the earlier revision in which each appeared.

**Extend the example:** Compare the actual matrix’s C90, C99, C11, C17 and available C23/C2x modes. Keep the diagnostics and distinguish a failed compile from failed link or execution; do not claim support from a version alone.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: language history (included in the explanation above) — Separate C17 facilities from later additions and compiler extensions.
- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- Course notes: C dialect options (included in the explanation above) — Check -std modes and distinguish standard language facilities from GNU extensions.

**Optional further reading (internet required):**

- [C reference: language history](https://en.cppreference.com/w/c/language/history.html)
- [GCC manual: C dialect options](https://gcc.gnu.org/onlinedocs/gcc/C-Dialect-Options.html)

Native source: `native/examples/standards-evolution-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=standards-evolution-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

