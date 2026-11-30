# Header files and separate compilation

Complete Linux example, ready to edit and run in the browser terminal.

## 9.1 Header files and separate compilation

A header describes an interface that several source files can use. Compile the implementation and caller separately, then combine their compiled code.

Also editable and runnable inline in the browser course. Run here, or use Browser Linux for a full GCC build.

Preprocessing a source file and its included headers produces a translation unit. Compile each unit and link the results. Both main.c and operations.c include operations.h so the compiler can check the function declaration and definition against the same header. The declaration gives the name, parameter type and return type. The definition provides the function body. Compare [printf(3), LIBRARY](https://snowch.github.io/c-foundry/#/manual/printf.3/LIBRARY) (libc, -lc) with [sqrt(3), LIBRARY](https://snowch.github.io/c-foundry/#/manual/sqrt.3/LIBRARY) (libm, -lm). A usual C compiler driver already links the standard C runtime and libc. A native Linux toolchain may require an explicit extra library option such as -lm. Read [sqrt(3), SYNOPSIS](https://snowch.github.io/c-foundry/#/manual/sqrt.3/SYNOPSIS) for math.h and double sqrt(double x). Include the header to compile against its declaration; a header alone does not supply the external definition.

### operations.h

```c
#ifndef OPERATIONS_H
#define OPERATIONS_H
int twice(int value);
#endif
```

### operations.c

```c
#include "operations.h"

int twice(int value) {
    return value * 2;
}
```

### main.c

```c
#include <stdio.h>
#include "operations.h"

int main(void) {
    printf("%d\n", twice(21));
    return 0;
}
```

**Predict before running:** What will change in Console when the definition changes and main.c stays the same?

Output:

```text
42
```

main.c calls twice(21). operations.h declares twice, and operations.c defines it. Run code builds both source files in the inline runner. In the usual native build, compiling main.c to an object file succeeds, then linking needs the compiled definition of twice.

### Two source files build one program

Compile the caller and implementation, then link both objects.

operations.h declares int twice(int value). main.c includes it and calls twice(21). operations.c includes it and defines twice. Compile main.c to main.o and operations.c to operations.o. Linking these object files supplies the definition to the caller. Running the result prints 42.

**Watch for:** Do not include operations.c into main.c to simulate a module boundary. Include the header and compile the implementation separately.

**Check:** Which file belongs in an #include in the caller?

1. operations.h
2. operations.c

<details><summary>Answer</summary>

operations.h. The public header describes the interface; the implementation is a separately compiled translation unit.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/larger-programs/1). Choose operations.c above the editor. In twice, change return value * 2; to return value * 3;. Predict Console, then choose Run code. Identify which file supplies the changed behavior.

**Extend the example:** In the Browser Linux terminal, run cd ~/work/c-foundry/native/examples/larger-programs-1. Run gcc -std=c17 -c main.c -o /tmp/c-foundry-main.o to compile just the caller. Try gcc /tmp/c-foundry-main.o -o /tmp/c-foundry-twice and read the linker diagnostic. Run gcc -std=c17 /tmp/c-foundry-main.o operations.c -o /tmp/c-foundry-twice and then /tmp/c-foundry-twice. Explain what the second source file supplies. Optional documentation transfer: after testing the original multi-file example, open sqrt(3), LIBRARY and SYNOPSIS. Select main.c and use Editor tools → Export to save its current draft. Copy the complete program below into main.c only. Predict and run, then change x from 81.0 to 49.0 and to 0.0. Paste the exported caller back when finished so other source-file drafts stay intact. In Browser Linux, from /root/work/c-foundry run python3 tools/check_math_link.py --compiler gcc, then repeat with clang. This checker uses isolated scratch files and strict C17 at -O0 with -fno-builtin-sqrt to keep a real external call. It first compiles a copy missing math.h (read the compiler diagnostic), then compiles with the header, links the object without -lm and reports the actual outcome, and finally links with -lm and checks all three outputs. In the recorded native GCC x86-64 Linux run, linking without -lm failed. The prepared Browser Linux guest resolved sqrt without -lm with both GCC and Clang. All three compiler runs linked successfully with the documented -lm. Observe your own toolchain rather than assume failure. To reproduce the documented working link in your own scratch directory, use work=$(mktemp -d), then cp native/demos/math-link.c "$work/main.c", then gcc -std=c17 -O0 -fno-builtin-sqrt -c "$work/main.c" -o "$work/main.o", then gcc "$work/main.o" -lm -o "$work/program", then "$work/program". The driver option follows the object that needs its symbol. The checker does not edit your course files. The inline browser runner chooses its own WebAssembly library/link options; it is not this Linux experiment.

```c
#include <stdio.h>
#include <math.h>

int main(void) {
    double x = 81.0;
    double root = sqrt(x);
    printf("root=%.1f\n", root);
    return 0;
}
```

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: compilation stages (included in the explanation above) — Compare preprocessing, compilation, assembly, and linking; inspect -E, -S, and -c.
- Course notes: storage duration and linkage (included in the explanation above) — Separate an object’s lifetime from which declarations name it.

**Optional further reading (internet required):**

- [GCC manual: compilation stages](https://gcc.gnu.org/onlinedocs/gcc/Overall-Options.html)
- [C reference: storage duration and linkage](https://en.cppreference.com/w/c/language/storage_duration.html)

Native source: `native/examples/larger-programs-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=larger-programs-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

