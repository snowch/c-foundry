# Why code can behave differently under optimization

Complete Linux example, ready to edit and run in the browser terminal.

## 32.3 Why code can behave differently under optimization

A compiler may transform valid code while preserving required observable behavior and implementation contract; undefined behavior is not such a contract.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

The unsigned wrap and sum of 1 through 4 have required results under the supported C17 uint32_t target. Optimization can replace the loop with a constant or change instructions: source-level intermediate objects need not remain visible in assembly. Unspecified choices may still differ. Compare native -O0 and -O2 builds of identical source. If another program unexpectedly changes behavior, first review bounds, initialization, lifetime, aliasing and synchronization rather than assume a compiler defect.

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
  uint32_t x = UINT32_MAX;
  x += UINT32_C(1);
  unsigned sum = 0;
  for (unsigned i = 1; i <= 4; ++i)
    sum += i;
  printf("wrapped=%" PRIu32 " sum=%u\n", x, sum);
  return 0;
}
```

**Predict before running:** Which printed values are required even if the optimizer folds the loop?

Output:

```text
wrapped=0 sum=10
```

The source prints wrapped=0 sum=10. The native example uses its declared compiler flags; the inline runner has a configured C17 toolchain. Printed results do not show which instructions ran. Inspect actual assembly separately.

**Watch for:** Turning optimization off can hide a defect without fixing it.

**Check:** What should be checked first after an optimization-sensitive failure?

1. Lifetime, bounds, aliasing, initialization, and synchronization
2. Whether -O0 appears to work

<details><summary>Answer</summary>

Lifetime, bounds, aliasing, initialization, and synchronization. A valid source contract is the basis for expecting preserved behavior.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/3). Change x += UINT32_C(1) to x += UINT32_C(2). Predict wrapped=1 sum=10. Run; Restore before the following native comparison so both builds use identical source.

**Extend the example:** In Browser Linux from ~/work/c-foundry run mkdir -p .build/optimization. Compile and run gcc -std=c17 -O0 native/examples/c-guarantees-3/main.c -o .build/optimization/o0 then ./.build/optimization/o0. Repeat gcc -std=c17 -O2 native/examples/c-guarantees-3/main.c -o .build/optimization/o2 then ./.build/optimization/o2. Generate assembly with gcc -std=c17 -O0 -S native/examples/c-guarantees-3/main.c -o .build/optimization/o0.s and the corresponding -O2 command to .build/optimization/o2.s. Use cat on both files and compare main’s actual instructions and output; a compiler may fold the loop. Record compiler/target, not timing.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/c-guarantees-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

