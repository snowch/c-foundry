# Optional Part 2 lab: Debugging C with GDB

Read the lesson in any browser: https://snowch.github.io/c-foundry/#/chapter/files-bytes/7.
Run this optional lab in Browser Linux, which includes GDB. Locally, use Linux or WSL with GCC or Clang, GDB, Make, and Python 3. You can continue to Part 3 at any time.

## Investigate before editing

The array `4, 8, 12` should sum to 24. The starter prints 20 and all its array accesses stay within bounds. Form a hypothesis about the missing contribution before you step through the code. The helper requires each running total to fit in int.

From the repository root:

```sh
make debug-lab LAB=basics
make debug-check LAB=basics
make debug-gdb LAB=basics GDB_STATIC=1
```

The check command initially fails three cases and passes the empty-array case. The GDB command builds with `-g -O0` and stops in `sum_values`. Use `GDB_STATIC=1` in Browser Linux so GDB can reach the breakpoint. On a local Linux system you can omit that setting.

At the `(gdb)` prompt, run these commands one at a time:

```gdb
list
info args
print *values@count
backtrace
frame 1
frame 0
```

`print *values@count` uses GDB syntax to display the input elements. While stopped in `sum_values`, `frame 1` selects the caller and `frame 0` returns to the current function.

In Browser Linux, restart at the line that adds an element. `tbreak` sets a breakpoint that GDB removes after the first stop.

```gdb
delete breakpoints
tbreak native/debugging/basics/main.c:10
run
print i
print total
print values[i]
quit
```

Record the index, current total and value about to be added. Compare those observations with your hypothesis before editing.

## Optional stepping and watchpoint on local Linux or WSL

Start `make debug-gdb LAB=basics` on local Linux or WSL. From the first breakpoint, run each command separately.

```gdb
next
print total
set can-use-hw-watchpoints 0
watch total
continue
print i
info breakpoints
```

Record the first value change and the index. Read the number of the watchpoint on `total` and enter `disable NUMBER` using that number. `finish` runs until the current frame returns. Use `backtrace` to inspect the remaining frames, then quit.

## Repair and verify

Quit GDB, edit `native/debugging/basics/main.c`, then rebuild and check:

```sh
make debug-check LAB=basics
```

The checks expect 24 for ordinary, 7 for single, 0 for empty and -2 for negative. Add `const int extra[] = {-4, 4, 0};` alongside the other arrays and select it when the argument is `extra`, following the negative case. Predict the result. Rebuild with the check command and run `.build/debugging/basics/program extra`. Record the symptom, hypothesis, observation, source edit and test result.

After trying, compare `.reference/main.c` or run:

```sh
make debug-check LAB=basics REFERENCE=1
```

That checks the separate reference; it does not complete the student starter. Lab binaries and unique session directories live under `.build/debugging/basics/`. Every invocation preserves earlier sessions. `make clean` removes those artifacts, not source edits.

If GDB cannot launch a child process in a restricted container, use the supplied Browser Linux CI container or a local Linux session with debugging permitted. A working native terminal alone does not guarantee ptrace is available. The GDB environment command is not a command for the browser CLI.
