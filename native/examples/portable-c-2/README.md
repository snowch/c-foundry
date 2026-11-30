# Fixed-width types, endianness, and binary compatibility

Complete Linux example, ready to edit and run in the browser terminal.

## 33.2 Fixed-width types, endianness, and binary compatibility

Fixed-width types simplify an external protocol only when their availability and byte-size requirements are stated. Endianness still needs explicit encoding.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

uint32_t exists only when an implementation supplies an exact-width unsigned type. This fixture requires it and CHAR_BIT == 8. For 0x01020304 the prescribed file octets are 04 03 02 01; the first byte is the least significant. The codec handles values and bytes, not native struct padding, alignment, order, or version compatibility. A formatted text example is not a byte encoding contract. The little-endian fixture explicitly fixes its bytes, independent of numeric locale or how printf displays a value.

### A file format chooses its byte order

The same unsigned value can be encoded independently of host layout.

Encoding the value 513 as an unsigned four-byte little-endian field produces bytes 01, 02, 00, 00 in hexadecimal at offsets 0, 1, 2, and 3. The least significant byte is first. A decoder reconstructs 1 plus 2 times 256, giving 513; it does not copy a raw host struct.

Illustrative uint32_t field in a format requiring 8-bit bytes. This is not the complete row or file header.

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

_Static_assert(CHAR_BIT == 8, "This file format uses octets");

void put32(unsigned char *out, uint32_t value) {
  for (unsigned i = 0; i < 4; ++i)
    out[i] = (unsigned char)(value >> (8 * i));
}
uint32_t get32(const unsigned char *in) {
  uint32_t value = 0;
  for (unsigned i = 0; i < 4; ++i)
    value |= (uint32_t)in[i] << (8 * i);
  return value;
}

int main(void) {
  unsigned char bytes[4];
  put32(bytes, UINT32_C(0x01020304));
  printf("bytes=%u,%u,%u,%u value_ok=%d\n", (unsigned)bytes[0], (unsigned)bytes[1], (unsigned)bytes[2],
         (unsigned)bytes[3], get32(bytes) == UINT32_C(0x01020304));
  return 0;
}
```

Output:

```text
bytes=4,3,2,1 value_ok=1
```

put32 extracts four low-to-high octets by shifting the unsigned value 0, 8, 16 and 24 bits. get32 converts each stored byte to uint32_t before shifting it into the result. The test uses a separately specified literal input value; byte order does not depend on host memory layout.

**Encoding the supplied value into four octets**

| Byte index | Shift | Hex / decimal |
| --- | --- | --- |
| 0 | 0 | 04 / 4 |
| 1 | 8 | 03 / 3 |
| 2 | 16 | 02 / 2 |
| 3 | 24 | 01 / 1 |

**Watch for:** Using uint32_t inside a raw dumped struct does not remove padding or byte-order assumptions.

**Check:** Does a fixed-width field alone make raw structs portable files?

1. Yes
2. No

<details><summary>Answer</summary>

No. Layout, padding, byte order, and other representation choices remain.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/portable-c/2). Save your current draft before restoring or editing, and paste it back when finished. In main.c change both 0x01020304 constants to 0x11223344. Run code. Expect bytes=68,51,34,17 value_ok=1 (hexadecimal 44 33 22 11). Explain why the encoder defines this order independently of host layout.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/portable-c-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

