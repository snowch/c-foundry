# Chapter 49: Data layout and blocks

Part 10: SIMD foundations in C. Teaching baseline: C17.

Keep row identity while changing how fields occupy memory.

## Outcomes

- Compare actual object sizes and member stride.
- Copy initialized rows into separate contiguous columns.
- Partition a count into blocks and an exact tail.

## 49.1 Rows and contiguous columns

A row stores its fields together; columns store each field in its own array.

Use `sizeof` and `offsetof` to ask the implementation about actual object representation. The native and browser targets may differ. A struct array advances by sizeof(struct row), including padding. Separate arrays advance by sizeof their element. Neither arrangement guarantees speed. See [struct padding](https://snowch.github.io/c-foundry/#/chapter/structured-data/3).

### Inspect actual representation

In Browser Linux, from the repository root, observe the compiler target, row size, member offset and column element size. The copied starter is not your unsaved inline draft.

```text
cc -dumpmachine
d=$(mktemp -d)
cc -std=c17 -DREPORT_LAYOUT native/examples/simd-layout-1.c -o "$d/layout"
"$d/layout"
```

### main.c

```c
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <inttypes.h>

struct row { int32_t id; unsigned char score; };
int main(void) {
    const struct row rows[] = {{30,90},{10,20},{50,90}};
    int32_t ids[3];
    unsigned char scores[3];
    for (size_t i = 0; i < 3; ++i) {
        ids[i] = rows[i].id;
        scores[i] = rows[i].score;
    }
#ifdef REPORT_LAYOUT
    printf("row=%zu score offset=%zu column stride=%zu\n",
           sizeof(struct row), offsetof(struct row, score), sizeof scores[0]);
#endif
    for (size_t i = 0; i < 3; ++i)
        printf("%" PRId32 ":%u%s", ids[i], (unsigned)scores[i], i==2?"\n":" ");
    printf("row stride equals sizeof row: %d\n",
           sizeof rows / 3 == sizeof(struct row));
    return 0;
}
```

**Predict before running:** Predict the copied pairs before compiling.

Output:

```text
30:90 10:20 50:90
row stride equals sizeof row: 1
```

The pair at position 1 remains ID 10 and score 20. The separate score array has contiguous unsigned char elements, whereas adjacent row scores are separated by the full row size. Define REPORT_LAYOUT in a native build to print actual byte counts.

**Watch for:** Never assume rows have no padding or reinterpret a struct array as a score array. A C byte is not universally eight bits.

**Check:** What is the stride between adjacent row scores?

1. sizeof(struct row)
2. sizeof(unsigned char)
3. Always five bytes

<details><summary>Answer</summary>

sizeof(struct row). Each score is at the same member offset in consecutive struct objects.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-layout/1). Change {10,20} to {10,80}. Predict 30:90 10:80 50:90.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.

**Optional further reading (internet required):**

- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)
- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)

**Use the documentation (optional):** What determines the stride of adjacent structures in an array?

<details><summary>Compare your answer</summary>

The size of a complete structure includes any padding; consecutive array elements are separated by that size.

</details>

Native source: `native/examples/simd-layout-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-layout-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 49.2 Blocking without padding reads

Partition contiguous fields into blocks, then process just the remaining initialized elements.

Blocking changes visitation boundaries but not row identities. Here four is a modeled block width, not an instruction width. The bound test uses n - i; a separate tail never assumes extra storage. Compare [mask and tail handling](https://snowch.github.io/c-foundry/#/chapter/simd-memory/2).

### main.c

```c
#include <stdio.h>
#include <stddef.h>
static void show(const int *ids, size_t n, size_t width) {
    if (!width) { puts("width must be positive"); return; }
    size_t i = 0;
    while (n - i >= width) {
        printf("block %zu:", i);
        for (size_t k = 0; k < width; ++k) printf(" %d", ids[i+k]);
        puts("");
        i += width;
    }
    printf("tail %zu:", i);
    for (; i < n; ++i) printf(" %d", ids[i]);
    puts("");
}
int main(void) {
    const int ids[] = {30,10,50,20,40,60,70,80,90};
    const size_t width = 4;
    show(ids, 9, width);
    show(ids, 0, width);
    return 0;
}
```

**Predict before running:** Predict the second block and tail.

Output:

```text
block 0: 30 10 50 20
block 4: 40 60 70 80
tail 8: 90
tail 0:
```

Two complete blocks fit in nine elements; the tail starts at position eight. An empty input visits no array element.

**Watch for:** Zero width would prevent progress; the function rejects it before entering the loop. A block base is an array index, not a row identifier.

**Check:** Where does the scalar tail start for nine elements and width four?

1. 4
2. 8
3. 9

<details><summary>Answer</summary>

8. Two complete four-element blocks consume eight elements.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-layout/2). Change width to 2; predict four complete blocks and tail at 8. Then try width 0: both calls report width must be positive and return without visiting elements.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.

**Optional further reading (internet required):**

- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)
- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)

Native source: `native/examples/simd-layout-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-layout-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Transform row storage into columns and compare both results.

1. Run both examples.
2. Edit the score in row 1 from 20 to 80.
3. Change the block width to 2 and verify all rows are visited.

### Check your work

- The same values and row order survive the transformation.
- Actual layout is implementation dependent.
- No incomplete block is read as a complete vector.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=simd-layout-2
```

Chapter workspace command: `make chapter CHAPTER=simd-layout`.

Generated from dist/part10.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/simd-layout
