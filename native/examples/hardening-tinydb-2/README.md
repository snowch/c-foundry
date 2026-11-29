# Versioning the database format

Complete Linux example, ready to edit and run in the browser terminal.

## 34.2 Versioning the database format

Version checks are part of the decoder’s public contract. Unknown formats must not partially replace existing data.

The authored header is an independently specified complete empty-table candidate. Byte 4 holds the version; only version 1 is accepted by this codec. Byte 5 is the row width, byte 6 the count, byte 7 reserved zero. port_decode validates header and complete length before building a temporary table; assigns the caller only after all rows pass validation. Unknown version 99 rejects without modifying the live row's id, name, score or count. The existing native/cli/tinydb.c reader also checks version 1 but accepts up to 128 rows and validates the visible name through its first NUL; this eight-row audit codec also requires zero bytes from that terminator through the field end. For an Ada row, an ordinary X at file offset 16 (after the NUL) is accepted by the CLI as visible Ada and rejected by the audit reader. The version byte alone does not imply identical accepted inputs.

### main.c

```c
#include "portable.h"
#include <stdio.h>
#include <string.h>

int main(void) {
    unsigned char header[8] = {0x54, 0x44, 0x42, 0x31, 99, 40, 0, 0};
    PortTable live; memset(&live, 0, sizeof live);
    live.count = 1;
    live.rows[0].id = 9;
    strcpy(live.rows[0].name, "Keep");
    live.rows[0].score = 17;
    bool accepted = port_decode(header, sizeof header, &live);
    bool retained = live.count == 1 && live.rows[0].id == 9 &&
                    strcmp(live.rows[0].name, "Keep") == 0 && live.rows[0].score == 17;
    printf("accepted=%d preserved=%d count=%zu\n", accepted, retained, live.count);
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
accepted=0 preserved=1 count=1
```

The eight bytes are otherwise a valid version-1 empty table. With version 99 the codec rejects. The caller checks every logical field of its original row. Version 1 instead accepts an empty table and publishes count zero; no old row is part of the live logical result.

**Independently verified version-1 reader compatibility (all other fields valid unless noted)**

| File case | Existing CLI reader (128 rows) | Bounded audit reader (8 rows) |
| --- | --- | --- |
| Canonical 0–8 rows | Accept | Accept |
| Canonical 9–128 rows | Accept | Reject; preserve |
| Nonzero byte after name NUL | Accept visible name | Reject; preserve |
| Malformed UTF-8 | Reject | Reject; preserve |
| Unsupported version | Reject | Reject; preserve |

**Watch for:** Do not infer support for a new version from the existence of an old reader. A migration should read a verified source, produce a separately validated result and preserve the original file; this fixture does not implement migration. A migration needs an explicitly defined common subset and validation of both source and destination; no migration is implemented here.

**Check:** What is the live-state result after unknown-version rejection?

1. A partially decoded replacement
2. The previous state remains

<details><summary>Answer</summary>

The previous state remains. The loader commits its temporary state only after full validation.

</details>

**Try:** Edit the example in Browser Linux.  Select native/examples/hardening-tinydb-2/main.c in Browser Linux. Change header version 99 to 1 and run edited source: accepted=1 preserved=0 count=0. Change it to 2: accepted=0 preserved=1 count=1. Inspect the header checks in codec.c; the version policy, not a guessed struct layout, determines the result. Then run python3 tools/check_reader_compatibility.py --compiler gcc in Browser Linux. It constructs separate ordinary TDB1 fixtures and runs both actual readers, checks visible rows and preservation on audit rejection. No migration or stricter CLI behavior is implemented.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/hardening-tinydb-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=hardening-tinydb-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

