# Choosing a baseline and checking feature support

Complete Linux example, ready to edit and run in the browser terminal.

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

