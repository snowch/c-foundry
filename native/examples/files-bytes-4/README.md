# Undefined behavior, assertions, and debugging

Complete Linux example, ready to edit and run in the browser terminal.

## 10.4 Undefined behavior, assertions, and debugging

Undefined behavior means the C standard places no requirements on what happens for an invalid operation. Validate an index before an array access.

Also editable and runnable inline in the browser course. This program runs in the inline C17 toolchain. Use the optional GDB lesson for step-by-step inspection in Browser Linux.

The helper at assumes values points to a live array of at least count elements and index is below count. The assertions document part of that contract. Defining NDEBUG can disable assertions, so main also checks index before calling at. That check represents the boundary where a program rejects an invalid input.

### main.c

```c
#include <stdio.h>
#include <assert.h>

int at(const int *values, size_t count, size_t index) {
    assert(values != NULL);
    assert(index < count);
    return values[index];
}

int main(void) {
    const int values[] = {4, 8, 12};
    size_t index = 2;
    if (index >= 3) return 1;
    printf("%d\n", at(values, 3, index));
    return 0;
}
```

**Predict before running:** Which part of the program decides whether index 3 reaches the helper?

Output:

```text
12
```

The starter sets index to 2. The guard accepts it, so the program reads values[2] and prints 12. With index 3, main returns 1 before at receives the call.

**Watch for:** A dangling pointer is not safe because its address is non-null. Likewise, changing optimization settings may expose a bug, but does not make undefined behavior valid at another setting.

**Check:** Should an assertion be the only validation of untrusted input?

1. Yes
2. No

<details><summary>Answer</summary>

No. Assertions can disappear; external input still needs a runtime error-handling policy.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/files-bytes/4). Change size_t index = 2; to size_t index = 1;. Predict the value and choose Run code. Next set index to 3 and predict which guard runs. Inspect the run status and diagnostics, then restore index 2. Explain why the invalid index never reaches the array access.

**Extend the example:** With index set to 3, replace the guard with if (index >= 3) { puts("index rejected"); return 0; }. Run again. The explicit message shows the branch taken, while the successful exit lets Console display it.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read assert(3)](../../manuals/assert.3.txt) (included) — Check what the diagnostic macro does and how NDEBUG changes its behavior.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

Native source: `native/examples/files-bytes-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

