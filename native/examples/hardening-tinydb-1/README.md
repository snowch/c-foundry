# Auditing assumptions about types and memory

Complete Linux example, ready to edit and run in the browser terminal.

## 34.1 Auditing assumptions about types and memory

An assumption audit checks where input sizes, arithmetic ranges, alignment, and lifetimes cross API boundaries.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

For a nonzero element width, count <= SIZE_MAX / width ensures the product fits size_t. The helper below uses sizeof(int), which is never zero. This example rejects count zero by policy; it checks the largest representable product without allocating or accessing an array. The bytes parameter must point to a live, writable size_t output object. The helper writes that object through *bytes on success, and leaves it unchanged on rejection. Successful size arithmetic does not promise allocation success. A real owner must check allocation and release on every completed ownership path.

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

bool int_array_bytes(size_t count, size_t *bytes) {
    if (!count || count > SIZE_MAX / sizeof(int)) return false;
    *bytes = count * sizeof(int);
    return true;
}
int main(void) {
    _Static_assert(sizeof(int) > 1, "fixture requires multi-byte int");
    size_t count = SIZE_MAX, bytes = 77;
    bool accepted = int_array_bytes(count, &bytes);
    printf("oversize_rejected=%d output_preserved=%d\n", !accepted, bytes == 77);
    bytes = 77;
    bool zero = int_array_bytes(0, &bytes);
    printf("zero_rejected=%d output_preserved=%d\n", !zero, bytes == 77);
    size_t last = SIZE_MAX / sizeof(int);
    bool fits = int_array_bytes(last, &bytes);
    printf("last_fits=%d exact_product=%d\n", fits, bytes == last * sizeof(int));
    return 0;
}
```

Output:

```text
oversize_rejected=1 output_preserved=1
zero_rejected=1 output_preserved=1
last_fits=1 exact_product=1
```

The SIZE_MAX count fails the division bound, leaving bytes at 77. Reset the sentinel and reject zero by policy. The last mathematically fitting count multiplies safely. None of these calls allocates memory.

### Check the count before multiplying

Why must the guard run before count * sizeof(int)?

Why must the guard run before count * sizeof(int)? count ≤ SIZE_MAX / sizeof(int)?. Yes. Multiplication fits size_t. Apply the separate zero-count and allocation-failure policies.; No · starter uses SIZE_MAX. Reject without multiplying. oversize_rejected=1; no huge allocation is attempted.. The guard prevents size_t multiplication wrap from producing a smaller allocation request. It does not prove an allocation will succeed or validate later indexing.

The guard prevents size_t multiplication wrap from producing a smaller allocation request. It does not prove an allocation will succeed or validate later indexing. Illustration of the supplied example; edits do not update this picture.

**Watch for:** A NULL check after an already overflowing multiplication does not repair the requested size.

**Check:** When must multiplication overflow be checked?

1. Before multiplying
2. Only after malloc fails

<details><summary>Answer</summary>

Before multiplying. An overflowed size may request a small allocation and later cause an out-of-bounds write.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/hardening-tinydb/1). Change the first count from SIZE_MAX to 8. Run code: oversize_rejected=0 output_preserved=0; the output object now holds 8 * sizeof(int), not 77. Then use SIZE_MAX / sizeof(int) + 1: oversize_rejected=1 output_preserved=1, so the sentinel stays 77. In both cases the later lines stay zero_rejected=1 output_preserved=1 and last_fits=1 exact_product=1. No array is allocated or accessed.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

Native source: `native/examples/hardening-tinydb-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=hardening-tinydb-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

