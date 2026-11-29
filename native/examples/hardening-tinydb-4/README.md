# Sanitizers and portability checks

Complete Linux example, ready to edit and run in the browser terminal.

## 34.4 Sanitizers and portability checks

Sanitizers observe executed behavior and catch selected invalid operations. Combine them with strict builds, input validation, and independent expectations.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

The actual portable table decoder rejects inputs shorter than its eight-byte header, before reading header fields or assigning caller output. The caller checks count, ID, name and score independently. Instrumentation can detect selected invalid executed operations; it does not replace checking the length or the preserved logical state.

### main.c

```c
#include "portable.h"
#include <stdio.h>
#include <string.h>

int main(void) {
    unsigned char bytes[3] = {0};
    PortTable live; memset(&live, 0, sizeof live);
    live.count = 1;
    live.rows[0].id = 9;
    strcpy(live.rows[0].name, "Keep");
    live.rows[0].score = 17;
    bool rejected = !port_decode(bytes, sizeof bytes, &live);
    bool preserved = live.count == 1 && live.rows[0].id == 9 &&
        strcmp(live.rows[0].name, "Keep") == 0 && live.rows[0].score == 17;
    printf("short_rejected=%d output_preserved=%d\n", rejected, preserved);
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
short_rejected=1 output_preserved=1
```

The three-byte array cannot hold a full header. port_decode checks size < 8 first; the rest of the expression is not evaluated. Output remains the initialized one-row table.

**Watch for:** A clean sanitizer run does not explore unexecuted paths or establish crash durability.

**Check:** What does a clean sanitizer run establish?

1. All possible inputs are correct
2. No selected violation was detected on exercised paths

<details><summary>Answer</summary>

No selected violation was detected on exercised paths. The scope is the actual instrumentation and executions.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/hardening-tinydb/4). Change bytes[3] to bytes[7], leaving all bytes zero. Run code; both printed flags stay 1. In Browser Linux run make example EXAMPLE=hardening-tinydb-4 CC=gcc; the independent host suite can also run with make check-portability SANITIZE=1 when a sanitizer runtime is available. Neither path deliberately executes an invalid access.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: instrumentation (included in the explanation above) — Read what each sanitizer observes and which runtime/toolchain it needs.
- Course notes: warning options (included in the explanation above) — Look up a diagnostic option and the conditions it reports.

**Optional further reading (internet required):**

- [GCC manual: instrumentation](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html)
- [GCC manual: warning options](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)

**Use the documentation (optional):** Does a sanitizer report establish that every possible memory bug has been found?

<details><summary>Compare your answer</summary>

No. Instrumentation checks selected classes of behavior in executed paths. Read the chosen sanitizer’s contract, retain independent fixtures, and test other toolchains and targets.

</details>

Native source: `native/examples/hardening-tinydb-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=hardening-tinydb-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

