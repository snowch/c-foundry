# Endianness and explicit serialization

Complete Linux example, ready to edit and run in the browser terminal.

## 10.3 Endianness and explicit serialization

Serialization converts values into a specified sequence of bytes. Define each field’s width and byte order so another program can reconstruct the values.

Also editable and runnable inline in the browser course. Run here, or use Browser Linux for a full GCC build.

This program requires eight-bit bytes and uint32_t. Shifting by 0, 8, 16 and 24 bits brings each group of eight into the low positions. Converting to unsigned char keeps those low eight bits. The encoder stores the least significant byte first, giving little-endian order. The decoder shifts each byte back into place as uint32_t and combines the pieces with OR. With data from outside the program, first check that four input bytes are available.

### main.c

```c
#include <stdio.h>
#include <stdint.h>
#include <limits.h>

int main(void) {
    if (CHAR_BIT != 8) return 1;
    uint32_t value = UINT32_C(0x12345678);
    unsigned char bytes[4];
    for (unsigned i = 0; i < 4; i++) bytes[i] = (unsigned char)(value >> (8 * i));
    uint32_t decoded = (uint32_t)bytes[0] | ((uint32_t)bytes[1] << 8) |
                       ((uint32_t)bytes[2] << 16) | ((uint32_t)bytes[3] << 24);
    printf("%02x %02x %02x %02x\nround trip=%d\n",
           (unsigned)bytes[0], (unsigned)bytes[1],
           (unsigned)bytes[2], (unsigned)bytes[3], decoded == value);
    return 0;
}
```

**Predict before running:** Which byte will be stored at index 0 after changing the number to 0x00000102?

Output:

```text
78 56 34 12
round trip=1
```

The number 0x12345678 has byte groups 12, 34, 56 and 78 from highest to lowest significance. The array stores 78, 56, 34 and 12 at offsets 0 through 3. These byte positions follow the encoding on any supported host byte order. The decoder reconstructs the original value.

### Four ordered bytes encode one number

Array indexes increase as the significance of these bytes decreases.

The starter stores 0x12345678 in little-endian order. Index 0 contains 78 in hexadecimal. Index 1 contains 56, index 2 contains 34 and index 3 contains 12. The encoder selects those bytes by shifting right by 0, 8, 16 and 24 bits in turn.

Each cell shows one hexadecimal byte of the starter’s encoded array.

**Watch for:** Writing a raw struct bakes in padding and representation assumptions. Casting the input buffer to an integer pointer can also violate alignment or aliasing rules.

**Check:** What determines the byte order in this encoded array?

1. The explicit extraction and reconstruction rules
2. The host’s native layout

<details><summary>Answer</summary>

The explicit extraction and reconstruction rules. The representation is specified by the algorithm rather than a raw memory dump.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/files-bytes/3). Change 0x12345678 to 0x00000102. Predict the four hexadecimal bytes and round trip=. Choose Run code and explain how the shift and conversion determine the first byte.

**Extend the example:** Set value to UINT32_C(0x00001234). Initialize the array as unsigned char bytes[4] = {0x34, 0x12, 0, 0}; and remove the encoding loop. Change the output label round trip to fixture. Run the decoder on these known bytes and check fixture=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/files-bytes-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

