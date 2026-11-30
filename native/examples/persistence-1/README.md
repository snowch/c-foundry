# Encoding a file header and schema

Complete Linux example, ready to edit and run in the browser terminal.

## 25.1 Encoding a file header and schema

A header is a small byte sequence at the start of a file that identifies its format and supplies information for reading it. Unsupported versions require rejection or an explicit migration.

Also editable and runnable inline in the browser course. Run and change the format example here. The same source also builds with a native C17 toolchain.

The header has eight bytes: offsets 0–3 are magic TDB1 (54 44 42 31 hexadecimal); offset 4 is version 1; offset 5 is record width 40 decimal (0x28); offset 6 is row count, at most eight; offset 7 is reserved zero. For n records the complete flat file needs 8 + 40n bytes. This example checks CHAR_BIT == 8; later records use uint32_t. Magic identifies a format, not authenticity. This starter only constructs the header array, not a complete file. TinyDB checkpoint 3 on the Part 5 project page uses different magic bytes (TDB3), version 1 and a one-byte bounded count. A TDB1 reader cannot assume it shares this layout.

### A header tells a decoder how to read the following bytes

The course format uses an explicit eight-byte header before the rows.

The example header has magic TDB1 at offsets 0 through 3, version 1 at offset 4, row width 40 at offset 5, row count 2 at offset 6, and reserved zero at offset 7. Two forty-byte rows follow the eight-byte header, giving an eighty-eight-byte example file. A decoder validates the header before loading rows.

This is the course’s small TDB1 format with 8-bit bytes, not a raw C struct. Boxes are not proportional to field widths.

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
_Static_assert(CHAR_BIT == 8, "eight-bit format required");

int main(void) {
  unsigned char header[8] = {0x54, 0x44, 0x42, 0x31, 1, 40, 2, 0};
  printf("version=%u record_bytes=%u rows=%u reserved=%u\n", (unsigned)header[4],
         (unsigned)header[5], (unsigned)header[6], (unsigned)header[7]);
  return 0;
}
```

**Predict before running:** How long would a complete file with two declared records be?

Output:

```text
version=1 record_bytes=40 rows=2 reserved=0
```

The array advertises two records. Console prints version 1, width 40, rows 2 and reserved 0. A valid complete file would have 88 bytes; the array has only eight. The reader must check magic, version, width, reserved byte, count, all declared records and clean end of file.

**Watch for:** An application must not treat an unknown version as if it were the current format.

**Check:** What should an unsupported version cause?

1. Explicit rejection or a defined migration path
2. An unchecked raw-struct read

<details><summary>Answer</summary>

Explicit rejection or a defined migration path. Different layouts need deliberate compatibility handling.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/persistence/1). Change header[6] from 2 to 3. Predict the fields, run and calculate the required complete file length: 128 bytes. The array is still eight bytes; the 128-byte total is a coincidence, not pager integration.

**Extend the example:** Use the later loader to reject a wrong magic, version, record width, reserved byte and count. The loader must not publish the replacement table until all checks succeed.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/persistence-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=persistence-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

