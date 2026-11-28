# Optional lab: Debugging C with GDB

Complete Linux example, ready to edit and run in the browser terminal.

## 10.7 Optional lab: Debugging C with GDB

Investigate a program that runs but calculates a wrong total. GDB can stop the program and show the values that lead to the result. This investigation is optional and runs in Browser Linux.

The program should sum 4, 8 and 12 to 24. The original prints 20. Its array accesses stay within bounds. Form a hypothesis about the missing contribution, then inspect the inputs and first loop iteration before changing the source. The lab builds with debug information so GDB can show the C variables and locations.

## Optional GDB lab: investigate, repair, verify (optional)

Run in the Browser Linux terminal with GDB; the browser CLI does not provide GDB. Starter checks initially fail on purpose. Guide and editable source: `native/debugging/basics`.

```sh
make debug-lab LAB=basics
```

### Reproduce and state a hypothesis

The editable copy is native/debugging/basics/main.c. The repair check initially fails three cases and passes the empty case. Calculate the ordinary total and form a hypothesis about the missing contribution.

```text
make debug-lab LAB=basics
make debug-check LAB=basics
```

### Open real GDB

Run this in the full Browser Linux terminal and wait for the (gdb) prompt. A breakpoint pauses at a chosen location. This command links the debug program for the guest and stops in sum_values before its total initializer.

```text
make debug-gdb LAB=basics GDB_STATIC=1
```

### Inspect the inputs and call stack

Enter one command at a time. list shows nearby source, info args shows the inputs, and backtrace shows the call chain. The @ in print *values@count is GDB syntax for viewing several elements. frame 1 selects the caller and frame 0 returns to the current function.

```text
list
info args
print *values@count
backtrace
frame 1
frame 0
```

### Pause at the first addition

Delete the first breakpoint. Set a temporary breakpoint at the addition and run the program again. GDB pauses before the first addition and removes the temporary breakpoint. Record the index, the current total and the value about to be added. Quit before rebuilding. The native guide includes single-step and watchpoint commands for local Linux or WSL.

```text
delete breakpoints
tbreak native/debugging/basics/main.c:10
run
print i
print total
print values[i]
quit
```

### Repair the source and keep the regression

After leaving GDB, edit the source and use the repair check. Then add const int extra[] = {-4, 4, 0}; alongside the other arrays. Add an else if branch matching argv[1] to "extra", and select extra and its element count as the negative case does. Rebuild with the same check command and run the executable with extra. Compare its total with your independent calculation.

```text
make debug-check LAB=basics
.build/debugging/basics/program extra
```

<details><summary>Hint and separate reference</summary>

Compare the first visited index with the array’s first element. After trying, the separate reference is available with make debug-check LAB=basics REFERENCE=1. A reference pass does not grade the student copy.

</details>

### main.c

```c
/* Deliberately faulty lab starter. All accesses stay within the array. */
#include <stddef.h>
#include <stdio.h>
#include <string.h>

/* The caller supplies a live array and values whose running totals fit in int. */
int sum_values(const int *values, size_t count) {
    int total = 0;
    for (size_t i = 1; i < count; ++i) {
        total += values[i];
    }
    return total;
}

int main(int argc, char **argv) {
    const int ordinary[] = {4, 8, 12};
    const int single[] = {7};
    const int negative[] = {-5, 2, 1};
    const int *values = ordinary;
    size_t count = sizeof ordinary / sizeof ordinary[0];
    if (argc > 1 && strcmp(argv[1], "single") == 0) {
        values = single;
        count = 1;
    } else if (argc > 1 && strcmp(argv[1], "empty") == 0) {
        count = 0;
    } else if (argc > 1 && strcmp(argv[1], "negative") == 0) {
        values = negative;
        count = sizeof negative / sizeof negative[0];
    }
    int result = sum_values(values, count);
    printf("total=%d\n", result);
    return 0;
}
```

Output:

```text
total=20
```

The original-output check reproduces total=20. The repair check expects total=24 and also tests a single value, an empty input and mixed signs. Compare your explanation with the separate reference after the investigation.

**Watch for:** A watchpoint pauses when its watched value changes. Use the program’s contract to decide whether that change was correct. A debugger edit applies to the running process. An enduring repair requires a source edit and rebuild.

**Check:** You use GDB to set total to 24 and the output becomes correct. What still needs doing?

1. Mark the defect fixed because this run passed
2. Fix the source, rebuild, and add a regression test

<details><summary>Answer</summary>

Fix the source, rebuild, and add a regression test. The debugger changed one live process. The faulty loop remains in the source until you edit it and verify the rebuilt program.

</details>

**Try:** Edit the example in Browser Linux.  For the optional repair, edit native/debugging/basics/main.c after the GDB investigation. Use the repair command to check all four cases. The original command runs the separate starter that reproduces total=20.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: debugging a program (included in the explanation above) — Look up breakpoints, stepping, backtraces, and watchpoints in the native debugger.

**Optional further reading (internet required):**

- [GDB manual: debugging a program](https://sourceware.org/gdb/current/onlinedocs/gdb.html/)

Native source: `native/examples/files-bytes-7/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-7 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

