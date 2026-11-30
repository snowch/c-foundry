# Language standards versus compiler extensions

Complete Linux example, ready to edit and run in the browser terminal.

## 31.2 Language standards versus compiler extensions

Compiler extensions can be useful when isolated behind a checked interface, but they are not portable language guarantees.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

The source defaults FORCE_PORTABLE=1 to select uint64_t, an exact-width type available on the course targets. With FORCE_PORTABLE=0, the preprocessor checks GNU-compatible and __SIZEOF_INT128__ macros before the guarded __int128 and __extension__ declarations; these macros do not establish compiler identity or every extension operation. Storage bits are sizeof(Wide)×CHAR_BIT. The separate range check confirms the needed UINT64_MAX conversion, not all arithmetic. A real extension-dependent project needs an actual facility probe or explicit target requirement and a checked fallback. The same distinction applies to library APIs. [printf(3), STANDARDS](https://snowch.github.io/c-foundry/#/manual/printf.3/STANDARDS) marks dprintf as GNU and POSIX.1-2008, not ISO C. Unlike printf, dprintf writes to a file descriptor. [SYNOPSIS](https://snowch.github.io/c-foundry/#/manual/printf.3/SYNOPSIS) documents that on glibc since 2.10, _POSIX_C_SOURCE >= 200809L exposes dprintf; older glibc used _GNU_SOURCE. These are glibc header rules, not the C standard revision. The bundled [feature_test_macros(7)](https://snowch.github.io/c-foundry/#/manual/feature_test_macros.7) explains why a requested macro must precede all headers (or be supplied in the compiler command).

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

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/standards-evolution/2). Change threshold=64 to threshold=128. Predict fallback pass=0. Restore the threshold; change FORCE_PORTABLE from 1 to 0 and observe actual branch and width. Then set threshold=128 in that configuration: only a width at least 128 reports pass=1. Expand Browser Linux and source files below the example, choose Open Browser Linux, start it and wait for Linux is ready. In the source editor select native/examples/standards-evolution-2/main.c, repeat the edits and choose Run edited source in Linux. Compare the actual branch and width; do not assume every host selects extension.

**Extend the example:** Reset to FORCE_PORTABLE=1. The fallback preserves UINT64_MAX but cannot supply an unstated wider arithmetic contract. Use an exact compile/link/run probe for any additional required extension facility before making it a target requirement.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: language history (included in the explanation above) — Separate C17 facilities from later additions and compiler extensions.
- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- Course notes: C dialect options (included in the explanation above) — Check -std modes and distinguish standard language facilities from GNU extensions.

**Optional further reading (internet required):**

- [C reference: language history](https://en.cppreference.com/w/c/language/history.html)
- [GCC manual: C dialect options](https://gcc.gnu.org/onlinedocs/gcc/C-Dialect-Options.html)

Native source: `native/examples/standards-evolution-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=standards-evolution-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

