# Declarations, definitions, linkage, and static

Complete Linux example, ready to edit and run in the browser terminal.

## 9.2 Declarations, definitions, linkage, and static

Linkage determines whether declarations refer to the same object or function. Scope controls where a name is visible. Storage duration controls how long an object exists.

Also editable and runnable inline in the browser course. Run here, or use Browser Linux for a full GCC build.

`extern int operations;` in counter.h lets other translation units name operations. counter.c defines that object once with `int operations = 0;`. At file scope, `static int private_count;` gives private_count internal linkage. Other translation units can use read_private to obtain its value. Both counters have static storage duration and live for the whole program. An external function declaration permits compilation of a call but the implementation must be supplied during linking. In the sqrt transfer, the math.h declaration and the actual provider of sqrt are distinct. A missing declaration is a compile problem; an unresolved symbol after a successful compile is a link problem. Read the actual diagnostic to distinguish them.

### counter.h

```c
#ifndef COUNTER_H
#define COUNTER_H
extern int operations;
void tick(void);
int read_private(void);
#endif
```

### counter.c

```c
#include "counter.h"

int operations = 0;
static int private_count;

void tick(void) { operations++; private_count++; }
int read_private(void) { return private_count; }
```

### main.c

```c
#include <stdio.h>
#include "counter.h"

int main(void) {
    tick();
    tick();
    printf("calls=%d private=%d\n", operations, read_private());
    return 0;
}
```

**Predict before running:** What values reach Console after a third tick, and how does main read each one?

Output:

```text
calls=2 private=2
```

Both counters start at zero. Each tick increments both. main reads operations through the declaration in counter.h and obtains private_count by calling read_private. The header supplies a declaration of operations. Its one definition is in counter.c.

### A shared declaration refers to one definition

Which state can main name directly, and which stays inside counter.c?

counter.h declares extern int operations and the tick and read_private functions. counter.c defines the one operations object and a separate static private_count object. main.c calls tick twice, which increments both objects. main can name operations through the header, but obtains private_count only by calling read_private. Both reported counts are 2.

Both source files include counter.h. operations has one definition in counter.c; private_count stays private to that file.

**Watch for:** Defining a shared mutable global in a header can produce multiple definitions at link time. Prefer module functions when they make state ownership clearer.

**Check:** How many source files should define the exported operations object?

1. Exactly one
2. Every file that includes the header

<details><summary>Answer</summary>

Exactly one. The extern declaration may appear in several translation units. The used external object has one definition in the program.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/larger-programs/2). Choose main.c above the editor. Insert tick(); immediately before printf. Predict calls= and private=, then choose Run code. Which counter does main name directly, and which does it read through a function?

**Extend the example:** Restore the starter. In main.c, add extern int private_count; before main. Replace read_private() in the printf call with private_count. Choose Run code and read the diagnostic. Restore the starter and run again. Explain why this declaration in main.c has no matching external definition.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: preprocessing (included in the explanation above) — Find inclusion, conditional compilation, and macro replacement rules.
- Course notes: storage duration and linkage (included in the explanation above) — Separate an object’s lifetime from which declarations name it.

**Optional further reading (internet required):**

- [C reference: preprocessing](https://en.cppreference.com/w/c/preprocessor.html)
- [C reference: storage duration and linkage](https://en.cppreference.com/w/c/language/storage_duration.html)

Native source: `native/examples/larger-programs-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=larger-programs-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

