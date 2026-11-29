# Chapter 34: TinyDB portability audit

Part 7: Writing portable C. Teaching baseline: C17.

Turn portability and correctness claims into verifiable contracts. Use a bounded eight-row TDB1 slice of TinyDB with the same codec in each fixture. Check arithmetic before allocation, validate before publishing a replacement table, compare complete logical rows and independently specified octets, and distinguish strict builds and instrumentation from proofs.

## Outcomes

- Record language, integer, encoding, filename, file-mode, and resource assumptions.
- Keep portable encode/decode logic independent of filesystem operations.
- Verify exact bytes and rejection preservation using independent fixtures.
- Interpret automated GCC, Clang, and MSVC builds and file-exchange results across Linux, macOS, and Windows.
- Distinguish file compatibility from atomic replacement, crash durability, locking, and concurrent-writer support.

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

## Build it yourself

Audit TinyDB assumptions, separate its codec from file access, and compare browser-lab results with automated cross-platform file checks.

1. Read native/portability/README.md and complete its assumptions table for your assembled database. Keep portable byte logic separate from host operations.
2. Use Browser Linux with the original topic 5 source: make example EXAMPLE=hardening-tinydb-5 KEEP_FILES=1 ; then python3 tools/check_release_fixture.py .build/files/hardening-tinydb-5/audit-output.tdb. The exact original 88-byte fixture must pass. Change score in a separate draft and compare bytes, size and decoded fields; do not overwrite a file you want to preserve.
3. Run python3 tools/check_reader_compatibility.py --compiler gcc in Browser Linux; compare the existing CLI and canonical audit reader on independent fixtures (0,1,8,9,128 rows, post-NUL suffix, malformed UTF-8, unknown version). Inspect both reader policies; no format migration is supplied.
4. Run make check-portability CC=gcc and repeat CC=clang; compare actual reports and hosted producer/consumer jobs. Read the fixture assertions in native/portability/tests.c.
5. Document what a future replacement/durability interface would promise. The current adapter creates new files only; it does not implement replacement, locks, or power-loss durability.

### Check your work

- Compare the retained original file with the independent 88-byte oracle and verify full decoded fields. A changed score is not the original fixture.
- Check length and capacity before accesses or publication; compare every live logical row field on rejection and every tested byte on successful exchange.
- Distinguish actual local GCC/Clang evidence from hosted MSVC/macOS results, strict diagnostics from instrumentation, and completed writes from crash durability.

Audit command (checks the documented portable target, not every extension):

```sh
make check-portability
```

Chapter workspace command: `make chapter CHAPTER=hardening-tinydb`.

Generated from dist/part7.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/hardening-tinydb
