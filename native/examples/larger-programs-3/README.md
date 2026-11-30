# Include guards and the preprocessor

Complete Linux example, ready to edit and run in the browser terminal.

## 9.3 Include guards and the preprocessor

The preprocessor handles directives before ordinary C compilation. This example uses a guard to process the contents of a header once per translation unit.

Also editable and runnable inline in the browser course. Run here, or use Browser Linux for a full GCC build.

`#ifndef SCALE_H` checks whether the preprocessing macro SCALE_H exists. The first inclusion defines it and supplies the body. A later inclusion in the same translation unit skips that body. The inner guard supplies the default FACTOR only when there is no earlier definition. A macro gives a name to a preprocessing replacement. `static` gives the function scale internal linkage. Some Linux manual SYNOPSIS sections also list feature-test macros for a particular libc. For example, [sqrt(3), SYNOPSIS](https://snowch.github.io/c-foundry/#/manual/sqrt.3/SYNOPSIS) lists glibc conditions for sqrtf and sqrtl, not for the basic sqrt used in the earlier transfer. The referenced [feature_test_macros(7)](https://snowch.github.io/c-foundry/#/manual/feature_test_macros.7) is included. Such macros affect declarations exposed by headers; they do not supply a linked function body. Part 7 revisits portable feature detection and version contracts.

### scale.h

```c
#ifndef SCALE_H
#define SCALE_H
#ifndef FACTOR
#define FACTOR 3
#endif
static inline int scale(int value) { return value * FACTOR; }
#endif
```

### main.c

```c
#include <stdio.h>
#include "scale.h"
#include "scale.h"

int main(void) {
    printf("%d\n", scale(7));
    return 0;
}
```

**Predict before running:** What will Console show after you change the default factor?

Output:

```text
21
```

main.c includes scale.h twice. Preprocessing leaves one function definition. With FACTOR set to 3, scale(7) returns 21. Another source file including scale.h would get its own internal definition of scale. The compiler can choose whether a call turns into inline machine instructions.

**Watch for:** A guard applies within one translation unit. Put the declaration of an ordinary external function in the shared header and put its one definition in a source file.

**Check:** Does an include guard protect against every linker multiple-definition problem?

1. Yes
2. No

<details><summary>Answer</summary>

No. It prevents repetition within one translation unit; separate translation units still need a correct linkage design.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/larger-programs/3). Choose scale.h above the editor. Replace #define FACTOR 3 with #define FACTOR 4. Predict the output and choose Run code. Explain how the two includes use the changed header.

**Extend the example:** In Browser Linux, run cd ~/work/c-foundry/native/examples/larger-programs-3. Enter gcc -E -P main.c | grep "static inline int scale" to find the single definition. Then enter gcc -std=c17 -DFACTOR=5 main.c -o /tmp/c-foundry-scale and /tmp/c-foundry-scale. The guest files begin with the original header. Explain why the command-line macro takes precedence over its default.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: preprocessing (included in the explanation above) — Find inclusion, conditional compilation, and macro replacement rules.
- Course notes: storage duration and linkage (included in the explanation above) — Separate an object’s lifetime from which declarations name it.

**Optional further reading (internet required):**

- [C reference: preprocessing](https://en.cppreference.com/w/c/preprocessor.html)
- [C reference: storage duration and linkage](https://en.cppreference.com/w/c/language/storage_duration.html)

**Use the documentation (optional):** Does an include guard stop duplicate external function definitions in different source files?

<details><summary>Compare your answer</summary>

No. It prevents repeated inclusion within a translation unit. Each source file is preprocessed separately; shared external definitions still need one definition and compatible declarations.

</details>

Native source: `native/examples/larger-programs-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=larger-programs-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

