# Audit and exchange TinyDB files across platforms

Complete Linux example, ready to edit and run in the browser terminal.

## 34.5 Audit and exchange TinyDB files across platforms

Finish with a concrete audit: publish the supported assumptions, compile a portable codec and file adapter separately, and verify database files produced by other hosts.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

The native/portability target implements a bounded TDB1 codec with no FILE, path, locale, or operating-system calls in its core. Its separate ISO C adapter uses binary streams and exclusive creation of a new, restricted ASCII basename. The format requires uint32_t, eight-bit bytes, and UTF-8 row names; the target also explicitly requires an ASCII-compatible execution character set. The suite validates a known fixture, every truncated prefix, malformed headers, duplicate IDs, invalid names, and unchanged outputs on codec rejection. Each OS reads the same binary fixture and exports artifacts that all other matrix hosts must validate and copy byte-for-byte. The worked example reads back the actual newly created file and compares all logical fields. The existing CLI's rename behavior remains a separate Windows/POSIX host contract; this slice does not implement replacement.

### Keep the portable rules behind an explicit host boundary

The same data contract can have different storage adapters.

A portable core defines encoding, validation, and data-operation rules. It calls an explicit host interface for storage and environment-dependent behavior. Separate adapters implement that interface for native files, browser storage, or a test fixture. Each adapter must document its actual failure and durability guarantees.

Adapters do not make every OS API portable; their contracts must be implemented and tested for each target.

### main.c

```c
#include "portable.h"
#include <stdio.h>
#include <inttypes.h>
#include <string.h>

int main(void) {
    PortTable table; memset(&table, 0, sizeof table);
    table.count = 2; table.rows[0].id = 1; table.rows[0].score = 90;
    table.rows[1].id = 2; table.rows[1].score = 80;
    strcpy(table.rows[0].name, "Ada"); strcpy(table.rows[1].name, "Grace");
    unsigned char bytes[PORT_BYTES]; size_t size = 0;
    if (!port_encode(&table, bytes, sizeof bytes, &size) || !port_write_new("audit-output.tdb", bytes, size)) return 1;
    unsigned char readback[PORT_BYTES]; size_t read_size = 0; PortTable restored; memset(&restored, 0, sizeof restored);
    if (!port_read("audit-output.tdb", readback, sizeof readback, &read_size) ||
        read_size != size || memcmp(readback, bytes, size) != 0 ||
        !port_decode(readback, read_size, &restored)) return 1;
    bool same = restored.count == table.count;
    for (size_t i = 0; same && i < table.count; ++i)
        same = restored.rows[i].id == table.rows[i].id &&
            strcmp(restored.rows[i].name, table.rows[i].name) == 0 &&
            restored.rows[i].score == table.rows[i].score;
    printf("rows=%zu bytes=%zu score=%" PRIu32 " readback=%d\n", table.count, size, table.rows[0].score, same);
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

### files.c

```c
/* ISO C file adapter. The restricted filename policy is deliberately narrower
 * than any supported OS. Relative ASCII basenames avoid a claim of Unicode
 * path portability through narrow fopen APIs. */
#include "portable.h"
#include <stdio.h>
#include <string.h>

bool port_name(const char *name) {
    size_t n = strlen(name);
    if (!n || n > 64 || name[0] == '.' || name[n-1] == '.') return false;
    char stem[65]; size_t used = 0;
    for (size_t i = 0; i < n; ++i) {
        unsigned char c = (unsigned char)name[i];
        if (!((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a) ||
              (c >= 0x30 && c <= 0x39) || c == 0x2d || c == 0x2e || c == 0x5f)) return false;
        if (used == i && c != 0x2e) stem[used++] = (char)(c >= 0x61 && c <= 0x7a ? c - 32 : c);
    }
    stem[used] = 0;
    if (strcmp(stem, "CON") == 0 || strcmp(stem, "PRN") == 0 || strcmp(stem, "AUX") == 0 || strcmp(stem, "NUL") == 0) return false;
    if (used == 4 && (memcmp(stem, "COM", 3) == 0 || memcmp(stem, "LPT", 3) == 0) && stem[3] >= '1' && stem[3] <= '9') return false;
    return true;
}
bool port_read(const char *name, unsigned char *bytes, size_t capacity, size_t *size) {
    if (!port_name(name)) return false;
    FILE *file = fopen(name, "rb");
    if (!file) return false;
    size_t n = fread(bytes, 1, capacity, file);
    bool ok = !ferror(file) && fgetc(file) == EOF && !ferror(file);
    if (fclose(file) != 0) ok = false;
    if (ok) *size = n;
    return ok;
}
bool port_write_new(const char *name, const unsigned char *bytes, size_t size) {
    if (!port_name(name)) return false;
    FILE *file = fopen(name, "wbx");
    if (!file) return false;
    bool ok = fwrite(bytes, 1, size, file) == size;
    if (fflush(file) != 0) ok = false;
    if (fclose(file) != 0) ok = false;
    if (!ok) (void)remove(name);
    return ok;
}
```

Output:

```text
rows=2 bytes=88 score=90 readback=1
```

The example creates a new named file audit-output.tdb, reopens it, compares every read byte to the encoded output and decodes it to compare every logical row. The independent original-fixture checker verifies the actual retained file against separately specified bytes. A changed score keeps the size but changes content; only the original sample is expected to pass that checker.

**Watch for:** This is an audited portability slice, not a claim that all course components or the complete database run unchanged on every host. The C17 exclusive-create adapter refuses existing destinations; it never implements replacement by deleting the old file first.

**Check:** Which test provides the strongest evidence that the supported hosts exchange the documented file format correctly?

1. Only a same-process encode/decode round trip
2. Every tested host validates and copies files from all producers against an independent byte fixture

<details><summary>Answer</summary>

Every tested host validates and copies files from all producers against an independent byte fixture. Independent fixtures catch shared codec mistakes, and cross-host artifact exchange exercises differences that a same-host round trip cannot reveal.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/hardening-tinydb/5). Run code, then change table.rows[0].score from 90 to 95. Run again: rows=2 bytes=88 score=95 readback=1. Use Browser Linux with the original source: make example EXAMPLE=hardening-tinydb-5 KEEP_FILES=1 ; then python3 tools/check_release_fixture.py .build/files/hardening-tinydb-5/audit-output.tdb. The original should pass exact independent bytes; the edited score is a different valid file, not the original fixture.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- Course notes: warning options (included in the explanation above) — Look up a diagnostic option and the conditions it reports.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [GCC manual: warning options](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)

Native source: `native/examples/hardening-tinydb-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=hardening-tinydb-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

