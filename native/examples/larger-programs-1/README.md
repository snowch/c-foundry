# Header files and separate compilation

Complete Linux example, ready to edit and run in the browser terminal.

## 9.1 Header files and separate compilation

A header describes an interface that several source files can use. Compile the implementation and caller separately, then combine their compiled code.

Also editable and runnable inline in the browser course. Run here, or use Browser Linux for a full GCC build.

Preprocessing a source file and its included headers produces a translation unit. Compile each unit and link the results. Both main.c and operations.c include operations.h so the compiler can check the function declaration and definition against the same header. The declaration gives the name, parameter type and return type. The definition provides the function body.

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

**Extend the example:** In the Browser Linux terminal, run cd ~/work/c-foundry/native/examples/larger-programs-1. Run gcc -std=c17 -c main.c -o /tmp/c-foundry-main.o to compile just the caller. Try gcc /tmp/c-foundry-main.o -o /tmp/c-foundry-twice and read the linker diagnostic. Run gcc -std=c17 /tmp/c-foundry-main.o operations.c -o /tmp/c-foundry-twice and then /tmp/c-foundry-twice. Explain what the second source file supplies.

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

