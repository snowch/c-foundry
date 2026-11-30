# Chapter 9: Building larger programs

Part 2: Understand memory and practical C. Teaching baseline: C17.

Split a program into source files and headers. Build them together, control which names the files share, and state what functions own or return on failure. This chapter builds on prototypes, structs, pointers and ownership. Use LIBRARY and SYNOPSIS in a C manual to distinguish a declaration from its linked implementation.

## Outcomes

- Separate header declarations from source definitions.
- Explain internal/external linkage, include guards, and configuration.
- Implement and test a small owned-record module across multiple files.
- Read a documented header and library requirement and distinguish an actual compile diagnostic from a link diagnostic.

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

## 9.4 Function pointers and callbacks

A function pointer identifies a function of a compatible type. A callback is a function you supply for another component to call through that pointer.

Also editable and runnable inline in the browser course. Run here, or use Browser Linux for a full GCC build.

`qsort` calls the comparison function you supply. It passes each element’s address as a const void pointer. compare_ints converts each address to const int * because the elements are ints. A negative result places a before b, zero makes them compare equal, and a positive result places a after b. Pass the array’s element count and size to qsort, and use the required callback type. Open [qsort(3), SYNOPSIS](https://snowch.github.io/c-foundry/#/manual/qsort.3/SYNOPSIS). The standard-library header is stdlib.h, and the comparison callback receives two const void pointers and returns int. Match the documented function-pointer type rather than casting an incompatible function. The [DESCRIPTION](https://snowch.github.io/c-foundry/#/manual/qsort.3/DESCRIPTION) section explains the negative, zero and positive contract.

### main.c

```c
#include <stdio.h>
#include <stdlib.h>

int compare_ints(const void *left, const void *right) {
    int a = *(const int *)left;
    int b = *(const int *)right;
    return (a > b) - (a < b);
}

int main(void) {
    int values[] = {7, -3, 0, 7};
    qsort(values, 4, sizeof values[0], compare_ints);
    for (size_t i = 0; i < 4; i++) printf("%s%d", i ? " " : "", values[i]);
    puts("");
    return 0;
}
```

**Predict before running:** How will reversing the comparison order move the four values, including both copies of 7?

Output:

```text
-3 0 7 7
```

The expressions a > b and a < b each yield 0 or 1. Their difference gives the comparison sign using only those small values. qsort uses a consistent order to place the integers. The C interface leaves the sorting algorithm and the relative order of equal elements to the implementation.

**Comparison signs in the original comparator**

| Relationship | a > b | a < b | Result |
| --- | --- | --- | --- |
| a < b | 0 | 1 | -1 |
| a == b | 0 | 0 | 0 |
| a > b | 1 | 0 | 1 |

**Watch for:** Subtracting a and b can overflow for extreme ints. Subtract their comparison results instead. Supply a compatible callback type so the library calls it with the correct arguments.

**Check:** Why would return a - b be unsafe for a comparator that must support every int pair?

1. It can overflow
2. qsort only accepts positive results

<details><summary>Answer</summary>

It can overflow. A comparator should handle every supported int pair without undefined signed overflow.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/larger-programs/4). In compare_ints, replace return (a > b) - (a < b); with return (a < b) - (a > b);. Predict the four values and choose Run code. Check where both copies of 7 appear.

**Extend the example:** Restore the starter. Add #include <limits.h> and use {INT_MAX, INT_MIN, 0, INT_MAX} for values. Predict the order and run. Reverse the comparator again and run. The printed integer bounds depend on the target.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: functions (included in the explanation above) — Read declarations, parameter types, and the rules for calling functions.
- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.

**Optional further reading (internet required):**

- [C reference: functions](https://en.cppreference.com/w/c/language/functions.html)
- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)

Native source: `native/examples/larger-programs-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=larger-programs-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 9.5 Interfaces, ownership contracts, and error reporting

A usable interface explains more than parameter types. State what it borrows, what it owns, how it reports failure, and what its outputs mean after failure.

Also editable and runnable inline in the browser course. Run here, or use the native command below with your own C toolchain.

A contract states the inputs a caller provides and the results the function promises. copy_name borrows a valid terminated source and writes through the caller’s pointer slot. If out is NULL, it returns BAD_INPUT. For a valid output slot, it first stores NULL. A null source gives BAD_INPUT and a failed allocation gives NO_MEMORY. On OK, the slot points to a new allocation whose owner must free it. This interface uses its own Status values, not errno. Check the returned status first; a nonzero errno left by an unrelated call would tell you nothing about copy_name. BAD_INPUT needs a corrected argument; NO_MEMORY can be propagated to a caller that owns the recovery decision. Do not retry either unconditionally. For a documented POSIX stream failure, save the actual error before cleanup as shown in [Text and binary file I/O](https://snowch.github.io/c-foundry/#/chapter/files-bytes/1). A successful compile and link do not establish a function’s runtime contract. Use the manual’s DESCRIPTION and RETURN VALUE for a library function, and its documented failure conditions for the actual interface. The project below has an application contract written in its header; a caller uses its own Status values rather than importing a different API’s error rule.

### main.c

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef enum { OK, BAD_INPUT, NO_MEMORY } Status;

Status copy_name(const char *source, char **out) {
    if (!out) return BAD_INPUT;
    *out = NULL;
    if (!source) return BAD_INPUT;
    size_t bytes = strlen(source) + 1;
    char *copy = malloc(bytes);
    if (!copy) return NO_MEMORY;
    memcpy(copy, source, bytes);
    *out = copy;
    return OK;
}

int main(void) {
    char *name = NULL;
    Status result = copy_name("Ada", &name);
    if (result != OK) return 1;
    printf("%s\n", name);
    free(name);
    name = NULL;
    printf("bad input=%d\n", copy_name(NULL, &name) == BAD_INPUT);
    return 0;
}
```

**Predict before running:** What will the two calls report after changing the first source to Grace?

Output:

```text
Ada
bad input=1
```

name begins as NULL. The first call returns OK and writes the address of its own copy of Ada into name. main prints that string and releases it, then resets name to NULL. The next call uses a null source and returns BAD_INPUT. The status line reports that result. An additional check can confirm that the output slot holds NULL.

**Results when the caller provides an output slot**

| Result | Value stored through out | Release responsibility |
| --- | --- | --- |
| OK | Pointer to the new copy | Caller releases the new copy |
| BAD_INPUT | NULL for a null source | No new allocation |
| NO_MEMORY | NULL | No new allocation |

**Watch for:** Use an output slot that can safely be overwritten. Release any allocation it already owns first, or use a separate slot. A present source must point to a valid terminated string. Do not replace an explicit application status with errno or report success after a failed operation.

**Check:** Which returned status transfers ownership of a newly allocated string through the output slot?

1. OK
2. BAD_INPUT
3. NO_MEMORY

<details><summary>Answer</summary>

OK. OK means the output slot points to the allocated copy. The caller takes responsibility for freeing it.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/larger-programs/5). Change copy_name("Ada", &name) to copy_name("Grace", &name). Predict and run. After the bad input printf, add printf("output_null=%d\n", name == NULL);. Run again and identify which result transferred a copy that needed free.

**Extend the example:** After the output_null check, add printf("slot_missing=%d\n", copy_name("Ada", NULL) == BAD_INPUT);. Run and identify which argument prevents this call from writing an output. The chapter’s Browser Linux project uses a separately compiled caller to check its record-store contract.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: functions (included in the explanation above) — Read declarations, parameter types, and the rules for calling functions.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: functions](https://en.cppreference.com/w/c/language/functions.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/larger-programs-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=larger-programs-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

Complete the TODOs in `native/projects/record-store`. Initial failure is expected; see the project README.

```sh
make project PROJECT=record-store
```

Chapter workspace command: `make chapter CHAPTER=larger-programs`.

Generated from dist/part2.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/larger-programs
