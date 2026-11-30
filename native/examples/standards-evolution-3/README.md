# Choosing a baseline and checking feature support

Complete Linux example, ready to edit and run in the browser terminal.

## 31.3 Choosing a baseline and checking feature support

Feature detection should test the facility you need. A standard-version test alone cannot account for partial implementations or optional APIs.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

This checks whether the claimed macro is at least 202311L; a provisional older C2x macro can coexist with implemented C23 features. Neither branch uses a C23 feature. An actual probe compiles a small source using the exact facility, then links and runs it where relevant. The standards-matrix command reports these stages and diagnostics separately; unsupported optional features do not imply the entire compiler is unusable. A fallback must preserve the actual needed contract. Distinguish these checks: -std=c17 selects language rules, _POSIX_C_SOURCE requests a POSIX API surface, and the actual compile, link and run results establish support for the tested call. The inline WebAssembly runner uses its own C17 library; it is not the prepared Browser Linux guest and neither is necessarily your own host Linux/glibc. An included Linux manual is documentation, not runtime detection.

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

**Extend the example:** Use the explicit PROBES dictionary in tools/standards.py as positive and negative source templates. Record one working facility and one rejected mode/facility combination; preserve the diagnostic. A build may define a capability macro only after the relevant probe succeeds, with a separately tested fallback. Manual transfer: read <a href="#/manual/printf.3/HISTORY">printf(3), HISTORY</a> and predict the C17 sizing result without allocating a destination. Use Editor tools → Export to save your current draft before replacing main.c with the complete source below. Run it; change id from 42 to 7 and then 105, predicting needed each time. Restore the starter if desired or paste back your saved draft. The default path is ISO C; it does not call dprintf at all. For actual POSIX verification, start Browser Linux, wait for Linux is ready, then from /root/work/c-foundry run python3 tools/check_manual_standards.py --compiler gcc and repeat with clang. The checker uses scratch files, first requests dprintf without the feature macro and records whether compilation rejects the call or the toolchain exposes it anyway, then compiles, links and runs the C17 and explicitly requested POSIX paths at all three values. POSIX emits an additional line through the stdout file descriptor; its return includes the newline, unlike the sizing call. Record actual outcomes; do not infer support from the manual or the mode flag. The checker does not overwrite your work.

```c
#include <stdio.h>
#ifdef USE_POSIX
#include <unistd.h>
#endif

int main(void) {
    int id = 42;
    int needed = snprintf(NULL, 0, "id=%d", id);
    if (needed < 0) return 1;
#ifdef USE_POSIX
    int written = dprintf(STDOUT_FILENO, "id=%d\n", id);
    if (written < 0 || written != needed + 1) return 1;
#endif
    printf("needed=%d\n", needed);
    return 0;
}
```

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

