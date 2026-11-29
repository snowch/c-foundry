# Multiple compilers and warning settings

Complete Linux example, ready to edit and run in the browser terminal.

## 34.3 Multiple compilers and warning settings

Compilers provide complementary diagnostics. Keep the same language baseline and fixtures when comparing their builds.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

Strict GCC and Clang builds use the same C17 flags and independently specified one-row fixture. main.c constructs a 48-byte expected sequence: eight header bytes followed by the 40-byte row; unspecified initializer positions are zero. It checks every encoded byte and all logical decoded fields. An encode/decode round trip alone can hide a shared format error. Compiler agreement and strict diagnostics are useful evidence, not a proof.

### main.c

```c
#include "portable.h"
#include <stdio.h>
#include <string.h>

int main(void) {
    PortTable source, copy;
    memset(&source, 0, sizeof source); memset(&copy, 0, sizeof copy);
    source.count = 1;
    source.rows[0].id = 7;
    strcpy(source.rows[0].name, "Ada");
    source.rows[0].score = 90;
    const unsigned char expected[48] = {
        [0]=0x54,[1]=0x44,[2]=0x42,[3]=0x31,[4]=1,[5]=40,[6]=1,
        [8]=7,[12]=0x41,[13]=0x64,[14]=0x61,[44]=90
    };
    unsigned char bytes[PORT_BYTES]; size_t size = 0;
    if (!port_encode(&source, bytes, sizeof bytes, &size)) return 1;
    bool exact = size == sizeof expected && memcmp(bytes, expected, sizeof expected) == 0;
    if (!port_decode(bytes, size, &copy)) return 1;
    bool same = copy.count == source.count && copy.rows[0].id == source.rows[0].id &&
        strcmp(copy.rows[0].name, source.rows[0].name) == 0 &&
        copy.rows[0].score == source.rows[0].score;
    printf("bytes=%zu exact_fixture=%d logical_roundtrip=%d\n", size, exact, same);
    return 0;
}
```

### portable.h

```c
#ifndef CF_PORTABLE_H
#define CF_PORTABLE_H
#include <limits.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#if !defined(UINT32_MAX) || CHAR_BIT != 8
#error "TDB1 requires uint32_t and eight-bit bytes"
#endif

_Static_assert('A' == 0x41 && 'a' == 0x61 && '0' == 0x30, "This target requires ASCII-compatible execution characters");

enum { PORT_CAPACITY = 8, PORT_BYTES = 8 + PORT_CAPACITY * 40 };
typedef struct { uint32_t id; char name[32]; uint32_t score; } PortRow;
typedef struct { PortRow rows[PORT_CAPACITY]; size_t count; } PortTable;
/* Decode commits only on success. Encode preserves output and length on failure.
 * Pointers designate live, suitably sized, nonoverlapping objects. */
bool port_decode(const unsigned char *bytes, size_t size, PortTable *out);
bool port_encode(const PortTable *table, unsigned char *bytes, size_t capacity, size_t *size);
/* Host boundary: restricted ASCII basename, binary streams, exclusive new file.
 * No overwrite, replacement, locking, fsync, or crash-durability promise. */
bool port_name(const char *name);
bool port_read(const char *name, unsigned char *bytes, size_t capacity, size_t *size);
bool port_write_new(const char *name, const unsigned char *bytes, size_t size);
#endif
```

### codec.c

```c
/* Portable core: no filesystem, process, locale, or native-layout dependency. */
#include "portable.h"
#include <string.h>

static uint32_t get32(const unsigned char *bytes) {
    uint32_t value = 0;
    for (unsigned i = 0; i < 4; ++i) value |= (uint32_t)bytes[i] << (8 * i);
    return value;
}
static void put32(unsigned char *bytes, uint32_t value) {
    for (unsigned i = 0; i < 4; ++i) bytes[i] = (unsigned char)(value >> (8 * i));
}
static bool name_ok(const char name[32]) {
    const unsigned char *p = (const unsigned char *)name;
    const char *end = memchr(name, 0, 32);
    if (!end || end == name) return false;
    size_t n = (size_t)(end - name);
    for (size_t i = n; i < 32; ++i) if (p[i] != 0) return false;
    for (size_t i = 0; i < n;) {
        unsigned char ch = p[i];
        if (ch < 32 || ch == 127) return false;
        if (ch < 128) { ++i; continue; }
        size_t width = ch >= 0xc2 && ch <= 0xdf ? 2 : ch >= 0xe0 && ch <= 0xef ? 3 : ch >= 0xf0 && ch <= 0xf4 ? 4 : 0;
        if (!width || width > n - i) return false;
        for (size_t j = 1; j < width; ++j) if ((p[i+j] & 0xc0) != 0x80) return false;
        if ((ch == 0xe0 && p[i+1] < 0xa0) || (ch == 0xed && p[i+1] >= 0xa0) ||
            (ch == 0xf0 && p[i+1] < 0x90) || (ch == 0xf4 && p[i+1] >= 0x90)) return false;
        i += width;
    }
    return true;
}
static bool table_ok(const PortTable *table) {
    if (table->count > PORT_CAPACITY) return false;
    for (size_t i = 0; i < table->count; ++i) {
        if (!table->rows[i].id || !name_ok(table->rows[i].name)) return false;
        for (size_t j = 0; j < i; ++j) if (table->rows[j].id == table->rows[i].id) return false;
    }
    return true;
}
bool port_encode(const PortTable *table, unsigned char *bytes, size_t capacity, size_t *size) {
    if (!table_ok(table)) return false;
    size_t n = 8 + table->count * 40;
    if (capacity < n) return false;
    unsigned char next[PORT_BYTES] = {0x54, 0x44, 0x42, 0x31, 1, 40, 0, 0};
    next[6] = (unsigned char)table->count;
    for (size_t i = 0; i < table->count; ++i) {
        unsigned char *row = next + 8 + i * 40;
        put32(row, table->rows[i].id);
        memcpy(row + 4, table->rows[i].name, 32);
        put32(row + 36, table->rows[i].score);
    }
    memcpy(bytes, next, n); *size = n;
    return true;
}
bool port_decode(const unsigned char *bytes, size_t size, PortTable *out) {
    static const unsigned char magic[] = {0x54, 0x44, 0x42, 0x31};
    if (size < 8 || memcmp(bytes, magic, 4) != 0 || bytes[4] != 1 || bytes[5] != 40 ||
        bytes[6] > PORT_CAPACITY || bytes[7] != 0 || size != 8 + (size_t)bytes[6] * 40) return false;
    PortTable next; memset(&next, 0, sizeof next); next.count = bytes[6];
    for (size_t i = 0; i < next.count; ++i) {
        const unsigned char *row = bytes + 8 + i * 40;
        next.rows[i].id = get32(row);
        memcpy(next.rows[i].name, row + 4, 32);
        next.rows[i].score = get32(row + 36);
    }
    if (!table_ok(&next)) return false;
    *out = next; return true;
}
```

Output:

```text
bytes=48 exact_fixture=1 logical_roundtrip=1
```

The score occupies the four little-endian octets at offsets 44–47. expected is a literal, not generated by the codec. If the source score changes without updating the fixture, the full logical round trip still matches but the independent byte comparison fails. This is an intentional safe test of the oracle.

**Watch for:** Suppressing a warning globally just to make a second compiler pass may hide a real contract problem.

**Check:** Does agreement between two compilers prove valid C?

1. No
2. Yes

<details><summary>Answer</summary>

No. Undiagnosed undefined behavior remains possible.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/hardening-tinydb/3). In main.c change only source.rows[0].score from 90 to 95; Run code: bytes=48 exact_fixture=0 logical_roundtrip=1. Then update only [44]=90 to [44]=95 in the independent expected array: both comparisons are 1. In Browser Linux run make example EXAMPLE=hardening-tinydb-3 CC=gcc and repeat CC=clang with the original fixture. Compare actual diagnostics and output.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: warning options (included in the explanation above) — Look up a diagnostic option and the conditions it reports.
- Course notes: instrumentation (included in the explanation above) — Read what each sanitizer observes and which runtime/toolchain it needs.

**Optional further reading (internet required):**

- [GCC manual: warning options](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)
- [GCC manual: instrumentation](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html)

Native source: `native/examples/hardening-tinydb-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=hardening-tinydb-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

