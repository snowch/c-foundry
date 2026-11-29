# Integer representation, alignment, object lifetime, and aliasing

Complete Linux example, ready to edit and run in the browser terminal.

## 32.2 Integer representation, alignment, object lifetime, and aliasing

Typed access needs a live object, correct type/alignment and valid bounds. Representation bytes are not a cast-created object.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

memcpy copies sizeof source representation bytes between a uint32_t object and an unsigned-char array, then into a compatible existing uint32_t object. Character-type access can inspect object representation. A cast does not turn a declared character array into a uint32_t object; incompatible typed lvalues, incorrect alignment, expired lifetime and out-of-bounds access are separate problems. Copying the valid representation back into an existing compatible object is safe here; arbitrary bytes need not represent a valid value of another type. Allocated storage has its own effective-type rules distinct from declared arrays.

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
  uint32_t source = UINT32_C(0x12345678), copy = 0;
  unsigned char bytes[sizeof source];
  memcpy(bytes, &source, sizeof bytes);
  memcpy(&copy, bytes, sizeof copy);
  printf("roundtrip=%d bytes=%zu\n", copy == source, sizeof bytes);
  return 0;
}
```

**Predict before running:** Does the byte copy require treating the unsigned-char array as a uint32_t object?

Output:

```text
roundtrip=1 bytes=4
```

On the eight-bit-byte uint32_t targets the valid representation is four bytes and the round trip preserves its value. bytes=4 counts storage bytes, not native byte order. The explicit file codec elsewhere specifies byte order independently.

**Watch for:** A byte-for-byte native representation round trip is not a portable external file encoding.

**Check:** Why avoid reading the unsigned-char bytes array by casting it to uint32_t *?

1. memcpy cannot copy integer values
2. Alignment and object-type requirements may not be satisfied

<details><summary>Answer</summary>

Alignment and object-type requirements may not be satisfied. memcpy transfers representation bytes without requiring a misaligned typed access.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/2). Change source from 0x12345678 to 0x12345679. Predict roundtrip=1 bytes=4. Add for (size_t i=0;i<sizeof bytes;++i) printf("%02x ",(unsigned)bytes[i]); then puts(""); before return to inspect actual representation bytes on this target. Do not infer a universal native byte order.

**Extend the example:** Draw a conceptual lifetime/alignment picture of the original typed object, byte array and destination. Explain why the array bounds and declared destination type matter without dereferencing an invalid cast.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read memcpy(3)](../../manuals/memcpy.3.txt) (included) — Check byte counts, valid object ranges, and the non-overlap requirement.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/c-guarantees-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

