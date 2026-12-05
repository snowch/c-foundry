# Chapter 33: Portable files, text, and platform interfaces

Part 7: Writing portable C. Teaching baseline: C17.

Write a portable C17 data core and explicit host adapters. State byte width, encoding, line framing, numeric bounds, file modes and supported guarantees before using operating-system services. Compare the same independently specified fixture across toolchains; portability is a tested contract, not a claim about every C host. Read manual contracts before choosing an API, and separate locale-dependent display from a portable stored representation.

## Outcomes

- Distinguish ISO C, POSIX, Win32, and Linux-specific contracts.
- Specify byte widths, byte order, file modes, and filename policy explicitly.
- Handle line endings, byte encodings, locale, bounded records, and numeric conversion.
- Check stream errors and use stream positions without assuming text byte offsets.
- Compile, link and execute specific capability probes; compare actual Linux, macOS and Windows fixture results, not platform-name guesses.
- Adapt a documented formatting example, follow a numbered cross-reference and predict the C-locale result before running.

## 33.1 Standard library versus operating-system APIs

Know which contract an API belongs to before calling it. Portable C is a language-and-library baseline, not a promise that every operating system offers the same services.

ISO C includes streams (fopen, fread, fputs, fflush), string processing, allocation, time interfaces, and the limited signal() facility. POSIX provides additional process and clock APIs; Win32 has different process, handle and synchronization services. /proc is a Linux host interface, not a file format or an ISO C facility. tmpfile creates a temporary binary update stream; it can fail on any host. Reposition before changing from writing to reading. Put required OS-specific capabilities behind an explicit interface, not inside the parser. Use the manual’s STANDARDS section to classify an interface, HISTORY to identify earlier versions, and SYNOPSIS to read the actual declaration. The Linux manual describes one implementation family; the inline C17 Wasm runtime and Browser Linux guest are distinct targets.

### Keep the portable rules behind an explicit host boundary

The same data contract can have different storage adapters.

A portable core defines encoding, validation, and data-operation rules. It calls an explicit host interface for storage and environment-dependent behavior. Separate adapters implement that interface for native files, browser storage, or a test fixture. Each adapter must document its actual failure and durability guarantees.

Adapters do not make every OS API portable; their contracts must be implemented and tested for each target.

### main.c

```c
#include <stdio.h>

int main(void) {
    FILE *file = tmpfile();
    if (!file) return 1;
    int ok = fputs("portable\n", file) >= 0 && fflush(file) == 0 && fseek(file, 0, SEEK_SET) == 0;
    char line[32];
    if (ok) ok = fgets(line, sizeof line, file) != NULL;
    if (fclose(file) != 0) ok = 0;
    if (!ok) return 1;
    printf("%s", line);
    return 0;
}
```

Output:

```text
portable
```

tmpfile opens the temporary stream; fputs writes text bytes; fflush and fseek prepare it for reading; fgets retrieves the line and fclose releases the stream on every successful-open path. The returned string contains a newline, so printing it does not require a second one.

**Which contract supplies the facility?**

| Contract | Example | Evidence |
| --- | --- | --- |
| ISO C17 | fputs / fgets / tmpfile | C library contract; check runtime return |
| POSIX | clock_gettime / fork | compile/link and runtime evidence |
| Win32 | native handles | host adapter contract |
| Linux-specific | /proc | explicit host capability |

**Watch for:** ISO C signal() exists, but POSIX signal masks, delivery rules, process groups, and signal-safe operations are additional contracts. Do not label all signal handling either universally available or universally Linux-only.

**Check:** Which dependency belongs outside a portable parser?

1. An explicit byte buffer and its length
2. Reading Linux /proc to discover process state

<details><summary>Answer</summary>

Reading Linux /proc to discover process state. The parser can operate on supplied bytes without depending on a particular host filesystem layout.

</details>

**Try:** Edit the example in Browser Linux.  Save your current draft before restoring or editing, and paste it back when finished. Open Browser Linux and select native/examples/portable-c-1/main.c in the source editor. Replace only the text portable in fputs with still portable and choose Run edited source in Linux. Expect still portable. Identify each ISO C call and the checks that prevent reading an unavailable line.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- [Read fopen(3)](../../manuals/fopen.3.txt) (included) — Read text/binary modes, creation behavior, and the failure result.
- [Read fread(3)](../../manuals/fread.3.txt) (included) — Check the difference between bytes and complete elements, and detect short reads.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/portable-c-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## 33.3 Feature detection and conditional compilation

Probe the facility you need with the selected compiler and libraries. A platform name or accepted language-mode flag does not establish that an API can be linked.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

The source defaults CF_HAVE_MONOTONIC to zero and reports the monotonic service as unconfigured. tools/check_portability.py compiles and links a separately supplied clock_gettime(CLOCK_MONOTONIC, ...) program with the selected toolchain, then executes the successful probe and compiles and tests the configured example. A compile or link failure selects the explicit unavailable branch. A configured service may still return a runtime error. Defining _POSIX_C_SOURCE before headers requests POSIX declarations, not an implementation. Feature-test macros request exposed declarations; compilation, linking and running a valid source establish evidence for that actual toolchain. A locale name is likewise a runtime capability, not guaranteed by a revision macro.

### Select a facility using evidence from the actual toolchain

A supported language mode and an available library API are separate checks.

Start with a required facility and the chosen C language baseline. Compile and, where necessary, link a small probe against the actual compiler and libraries. If supported, use the documented feature path. Otherwise select a tested fallback or report an unsupported target. A compiler name or revision macro alone is not sufficient evidence.

### main.c

```c
#ifndef CF_HAVE_MONOTONIC
#define CF_HAVE_MONOTONIC 0
#endif
#if CF_HAVE_MONOTONIC
#define _POSIX_C_SOURCE 200809L
#include <time.h>
#endif
#include <stdio.h>

int main(void) {
#if CF_HAVE_MONOTONIC
    struct timespec now;
    if (clock_gettime(CLOCK_MONOTONIC, &now) != 0) return 1;
#endif
    printf("monotonic_configured=%d\n", CF_HAVE_MONOTONIC);
    return 0;
}
```

Output:

```text
monotonic_configured=0
```

The normal example does not guess a platform capability. The portability runner records a compile/link result and passes the resulting macro explicitly when testing the other branch. A successful API probe still requires runtime errors to be handled.

**Watch for:** Compiler identity is not an API test. Cross-compilation may support compile/link probes while being unable to run the target binary, so separate configuration evidence from target execution evidence.

**Check:** If the monotonic-clock probe fails, what is an honest fallback?

1. Report that the required service is unavailable
2. Silently return a wall-clock value and promise monotonicity

<details><summary>Answer</summary>

Report that the required service is unavailable. A fallback may preserve a contract or explicitly report unsupported behavior; it must not silently change the meaning.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/portable-c/3). Save your current draft before restoring or editing, and paste it back when finished. Run the inline example (monotonic_configured=0). In Browser Linux run cd ~/work/c-foundry && make check-portability CC=gcc and repeat with CC=clang. Inspect the reported compile/link and execution evidence, or diagnostic if the probe fails. Inspect tools/check_portability.py for the exact probe. Compare the configured result with the conservative inline branch; do not infer capability from the compiler name.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: preprocessing (included in the explanation above) — Find inclusion, conditional compilation, and macro replacement rules.
- Course notes: language history (included in the explanation above) — Separate C17 facilities from later additions and compiler extensions.

**Optional further reading (internet required):**

- [C reference: preprocessing](https://en.cppreference.com/w/c/preprocessor.html)
- [C reference: language history](https://en.cppreference.com/w/c/language/history.html)

Native source: `native/examples/portable-c-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 33.4 A portable core and explicit host adapters

Separate portable data operations from the host that stores their bytes. A small interface makes dependencies and unsupported guarantees visible.

core.c emits four fixed octets through a ByteSink callback. sink.h describes the signature and borrowed context; host.c implements a FILE adapter. main.c uses the interface with a temporary binary stream, checks flush, seek, every byte and close, then calls two limited sinks: capacity zero rejects without writing; capacity two writes a prefix and reports false. A false return means complete emission did not succeed, not that everything was rolled back. No callback or context ownership is transferred. Read the callback’s signature and return contract together. A portable adapter can choose its own diagnostic formatting, but the core’s byte sink does not depend on locale-specific output.

### Keep the portable rules behind an explicit host boundary

The same data contract can have different storage adapters.

A portable core defines encoding, validation, and data-operation rules. It calls an explicit host interface for storage and environment-dependent behavior. Separate adapters implement that interface for native files, browser storage, or a test fixture. Each adapter must document its actual failure and durability guarantees.

Adapters do not make every OS API portable; their contracts must be implemented and tested for each target.

### main.c

```c
#include "sink.h"
#include <stdio.h>
#include <string.h>

typedef struct { unsigned char bytes[4]; size_t written; size_t capacity; } TestSink;
static bool limited_write(void *context, const unsigned char *bytes, size_t size) {
    TestSink *target = context;
    size_t take = size < target->capacity ? size : target->capacity;
    memcpy(target->bytes, bytes, take);
    target->written = take;
    return take == size;
}

int main(void) {
    FILE *file = tmpfile();
    if (!file) return 1;
    ByteSink sink = {file_write, file};
    int ok = emit_header(&sink) && fflush(file) == 0 && fseek(file, 0, SEEK_SET) == 0;
    unsigned char bytes[4];
    size_t n = ok ? fread(bytes, 1, sizeof bytes, file) : 0;
    if (fclose(file) != 0) ok = 0;
    const unsigned char expected[] = {0x54, 0x44, 0x42, 0x31};
    if (!ok || n != sizeof bytes || memcmp(bytes, expected, sizeof expected) != 0) return 1;
    printf("portable_bytes=%zu\n", n);
    TestSink none = {{0}, 0, 0}, partial = {{0}, 0, 2};
    ByteSink denied = {limited_write, &none}, short_sink = {limited_write, &partial};
    bool denied_ok = emit_header(&denied), short_ok = emit_header(&short_sink);
    printf("denied=%d denied_bytes=%zu short_rejected=%d short_bytes=%zu prefix_ok=%d\n",
           !denied_ok, none.written, !short_ok, partial.written,
           memcmp(partial.bytes, expected, partial.written) == 0);
    return 0;
}
```

### sink.h

```c
#ifndef CF_SINK_H
#define CF_SINK_H
#include <stdbool.h>
#include <stddef.h>
typedef struct { bool (*write)(void *, const unsigned char *, size_t); void *context; } ByteSink;
bool emit_header(const ByteSink *sink);
bool file_write(void *context, const unsigned char *bytes, size_t size);
#endif
```

### core.c

```c
#include "sink.h"
bool emit_header(const ByteSink *sink) {
    static const unsigned char bytes[] = {0x54, 0x44, 0x42, 0x31};
    return sink->write(sink->context, bytes, sizeof bytes);
}
```

### host.c

```c
#include "sink.h"
#include <stdio.h>
bool file_write(void *context, const unsigned char *bytes, size_t size) {
    FILE *file = context;
    return fwrite(bytes, 1, size, file) == size;
}
```

Output:

```text
portable_bytes=4
denied=1 denied_bytes=0 short_rejected=1 short_bytes=2 prefix_ok=1
```

The core invokes the chosen callback exactly once, passing the same four bytes. file_write compares fwrite's count with the requested size; limited_write copies at most its stated capacity and returns true only for a complete write. Both test adapters demonstrate how a failure propagates without changing the codec.

**Watch for:** Neither false nor fflush proves atomic publication or durable storage. A short write can leave a prefix. A production adapter must document cleanup, failure and publication semantics separately.

**Check:** Which component should decide how a file is replaced on a particular OS?

1. The platform adapter with a documented replacement contract
2. The byte encoder by assuming rename has identical semantics everywhere

<details><summary>Answer</summary>

The platform adapter with a documented replacement contract. Replacement semantics belong to the filesystem boundary; portable byte serialization can remain independent.

</details>

**Try:** Edit the example in Browser Linux.  Save your current draft before restoring or editing, and paste it back when finished. In Browser Linux select native/examples/portable-c-4/main.c. Change partial capacity from 2 to 4 in its initializer. Run edited source in Linux. Expect short_rejected=0 short_bytes=4 prefix_ok=1; the zero-capacity case still rejects. Find the single callback invocation in core.c.

**Extend the example:** Sketch separate POSIX and Win32 file-publication adapters. Document what each platform can establish about file contents and directory entries after successful synchronization.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: functions (included in the explanation above) — Read declarations, parameter types, and the rules for calling functions.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions

**Optional further reading (internet required):**

- [C reference: functions](https://en.cppreference.com/w/c/language/functions.html)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/portable-c-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 33.5 Text and binary streams, LF and CRLF

Choose text mode for logical text and binary mode for specified bytes. Treat line-ending normalization as an explicit input policy.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

Text mode may translate newline characters to the host representation; its saved position need not be a physical byte count. Binary mode preserves specified octets. The helper accepts an already complete field in writable storage with at least n+1 bytes; it removes one ending LF or CRLF, retains a lone CR and writes a terminating zero at the new end. It does not detect a truncated line. The stored format’s line framing is explicit. Locale-specific display and platform text translation are separate concerns; do not infer a complete record from either.

### main.c

```c
#include <stdio.h>
#include <string.h>

size_t strip_line_ending(char *text, size_t n) {
    if (n && text[n-1] == '\n') {
        --n;
        if (n && text[n-1] == '\r') --n;
    }
    text[n] = 0;
    return n;
}
int main(void) {
    char lf[] = "Ada\n", crlf[] = "Ada\r\n", lone[] = "Ada\r";
    size_t a = strip_line_ending(lf, strlen(lf));
    size_t b = strip_line_ending(crlf, strlen(crlf));
    size_t d = strip_line_ending(lone, strlen(lone));
    printf("lf=%zu crlf=%zu equal=%d lone_cr=%zu\n", a, b, strcmp(lf, crlf) == 0, d);
    return 0;
}
```

Output:

```text
lf=3 crlf=3 equal=1 lone_cr=4
```

Both supported terminators produce the same three-character record. The lone CR remains part of a four-byte payload. The caller owns an array with space for text[n]; this helper does not establish that fgets supplied an entire untruncated record.

### LF and CRLF end at the same text boundary

Which bytes does strip_line_ending remove?

Which bytes does strip_line_ending remove? Input bytes; Recognized ending; Returned text length. Ada \n; LF removed; 3; Ada \r \n; CRLF removed; 3; Ada \r; No LF: lone CR retained; 4. . . Spaces in this display separate the text from escape labels; they are not extra input bytes. The helper writes \0 at the new end. Text-mode translation is a separate host behavior.

Spaces in this display separate the text from escape labels; they are not extra input bytes. The helper writes \0 at the new end. Text-mode translation is a separate host behavior. Illustration of the supplied example; edits do not update this picture.

**Watch for:** Never strip all trailing whitespace from a field unless the grammar permits losing those characters. A buffer ending without LF may be the final complete record or only a prefix of a long line.

**Check:** Which mode preserves a byte-defined database file on Windows as well as Unix?

1. Binary mode, such as rb and wb
2. Text mode because a newline always occupies one byte

<details><summary>Answer</summary>

Binary mode, such as rb and wb. Binary mode avoids text-stream translations; the format still needs explicit widths, encoding, and validation.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/portable-c/5). Save your current draft before restoring or editing, and paste it back when finished. Change lone from Ada\r to Ada with no ending; Run code and expect lone_cr=3. Separately use an empty string for lone; expect lone_cr=0. Explain why only a final LF (optionally preceded by CR) changes the length.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/portable-c-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 33.6 Paths, filenames, case, and bounded construction

A path is interpreted by a host, not by the C language alone. Define filename policy and let callers supply locations instead of baking in Linux conventions.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

Absolute path syntax, separators, case sensitivity, Unicode path APIs, reserved names, symlinks, and path length limits vary by filesystem and host configuration. Even Windows and macOS have configurable case behavior. strcmp comparing two names does not establish that the filesystem treats them as different files. The example constructs a bounded relative path for a documented Unix-like adapter and checks snprintf truncation; another adapter can use its host rules. The audit project uses an even narrower common ASCII basename policy, including Windows device-name exclusions, to make its supported set testable. The bounded snprintf result is a would-have-written count. The path policy does not depend on locale-specific formatting or case folding; keep that policy explicit even if a host accepts other names.

### main.c

```c
#include <stdio.h>
#include <string.h>

static int format_path(char *out, size_t capacity, const char *directory, const char *name) {
    int required = snprintf(NULL, 0, "%s/%s", directory, name);
    if (required < 0 || (size_t)required >= capacity) return 0;
    int n = snprintf(out, capacity, "%s/%s", directory, name);
    return n == required;
}
int main(void) {
    char path[32];
    if (!format_path(path, sizeof path, "data", "people.tdb")) return 1;
    char short_path[4];
    int rejected = !format_path(short_path, sizeof short_path, "data", "people.tdb");
    printf("path=%s truncated_rejected=%d names_differ=%d\n", path, rejected, strcmp("Data.tdb", "data.tdb") != 0);
    return 0;
}
```

Output:

```text
path=data/people.tdb truncated_rejected=1 names_differ=1
```

format_path first calls snprintf with size zero to measure the required character count without writing; the count excludes the terminator. Reject if it is negative or at least the capacity. Only the fitting destination is formatted; check the second return against the first. The four-byte destination remains untouched. Comparing two names tests C strings only.

**Watch for:** FILENAME_MAX is not a universal promise that every possible path fits. Never treat a lexical basename whitelist as a sandbox against a hostile directory, symlinks, or concurrent filesystem changes.

**Check:** Does strcmp("Data.tdb", "data.tdb") != 0 prove two distinct files exist?

1. Yes, C string comparison defines filesystem identity
2. No, filesystem case and identity rules are a separate contract

<details><summary>Answer</summary>

No, filesystem case and identity rules are a separate contract. Names can compare differently while referring to the same object on a case-insensitive filesystem.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/portable-c/6). Save your current draft before restoring or editing, and paste it back when finished. Change people.tdb to people-2.tdb in the first format_path call. Run code: path=data/people-2.tdb, truncated_rejected=1. The second call still preflights the original name against four bytes. Does this guarantee the host will accept the longer path? Explain.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- [Read strcmp(3)](../../manuals/strcmp.3.txt) (included) — Check the meaning of negative, zero, and positive results.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/portable-c-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 33.7 Encodings, locale, and safe byte classification

Distinguish bytes, encoded characters, and locale-dependent classification. Make the external text encoding part of the format.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

A char may be signed, and passing a negative value other than EOF to isalpha, isspace, or toupper has undefined behavior. Convert a byte through unsigned char before classification. The C locale is available on hosted implementations, while installed locale names differ by host; a named UTF-8 locale is not universally present. This example sets the C locale and counts ASCII letters in a known UTF-8 byte sequence. Applying byte-wise ctype does not decode a multibyte character, perform Unicode case folding, or count user-perceived characters. UTF-8 validation and a byte-length limit are separate policies in the audit codec. Read [printf(3), EXAMPLES](https://snowch.github.io/c-foundry/#/manual/printf.3/EXAMPLES): the pi example uses %.5f to choose five digits after the radix; adapt the idea to a two-place display of a new reading. The date example also demonstrates that a format can depend on locale; its positional argument notation is not an ISO C17 guarantee. Follow [SEE ALSO](https://snowch.github.io/c-foundry/#/manual/printf.3/SEE_ALSO) to setlocale(3), then its SEE ALSO to localeconv(3). Section 3 means a library function, not Chapter 3. These two cross-references are included offline; external destinations or unavailable manual pages are labelled by the reader. Read [setlocale(3), DESCRIPTION](https://snowch.github.io/c-foundry/#/manual/setlocale.3/DESCRIPTION) for LC_NUMERIC and [localeconv(3), SYNOPSIS](https://snowch.github.io/c-foundry/#/manual/localeconv.3/SYNOPSIS) for locale.h and the struct lconv pointer. Read its [RETURN VALUE](https://snowch.github.io/c-foundry/#/manual/localeconv.3/RETURN_VALUE) before using decimal_point: the returned data may be overwritten, so do not modify it or retain it across later locale calls. The portable C locale uses a period; optional installed locale names and runtime behavior vary.

### main.c

```c
#include <ctype.h>
#include <locale.h>
#include <stdio.h>

int main(void) {
    if (!setlocale(LC_CTYPE, "C")) return 1;
    const unsigned char text[] = {0x43, 0x68, 0x6c, 0x6f, 0xc3, 0xa9};
    size_t letters = 0;
    for (size_t i = 0; i < sizeof text; ++i)
        if (isalpha((unsigned char)text[i])) ++letters;
    printf("utf8_bytes=%zu ascii_letters=%zu\n", sizeof text, letters);
    return 0;
}
```

Output:

```text
utf8_bytes=6 ascii_letters=4
```

The literal byte array has six bytes, not a terminating zero. The supported ASCII-compatible hosts classify C,h,l,o as letters in the C locale. C3 A9 is the UTF-8 encoding of é, not two decoded characters. The unsigned-char conversion satisfies ctype's input range, not Unicode decoding.

### Byte classification does not decode Unicode

Why are there 6 UTF-8 bytes but only 4 ASCII letters?

Why are there 6 UTF-8 bytes but only 4 ASCII letters? Known UTF-8 sequence: Chloé. C uses byte offsets 0: 43; h uses byte offsets 1: 68; l uses byte offsets 2: 6C; o uses byte offsets 3: 6F; é uses byte offsets 4 through 5: C3, A9. The C-locale isalpha calls recognize C,h,l,o. The two UTF-8 bytes of é do not separately become Unicode letters. This byte-defined input is not a C-wide Unicode classifier.

The C-locale isalpha calls recognize C,h,l,o. The two UTF-8 bytes of é do not separately become Unicode letters. This byte-defined input is not a C-wide Unicode classifier. Illustration of the supplied example; edits do not update this picture.

**Watch for:** Strlen counts bytes before a zero terminator, not Unicode characters. Setting a process-global locale also affects other library calls and needs coordination in threaded programs. Compare [printf(3), ATTRIBUTES](https://snowch.github.io/c-foundry/#/manual/printf.3/ATTRIBUTES) (MT-Safe locale) with [setlocale(3), ATTRIBUTES](https://snowch.github.io/c-foundry/#/manual/setlocale.3/ATTRIBUTES) (MT-Unsafe const:locale env) and [localeconv(3), ATTRIBUTES](https://snowch.github.io/c-foundry/#/manual/localeconv.3/ATTRIBUTES) (MT-Unsafe race:localeconv locale). These are Linux documentation contracts, not ISO C guarantees. The extension is single-threaded and changes locale before formatting. Do not concurrently change the process-wide locale or use shared locale data without the required coordination; read the [offline attributes(7) course notes](https://snowch.github.io/c-foundry/#/reference/manual-attributes) and revisit this in Part 8.

**Check:** What does casting to unsigned char before isalpha accomplish?

1. It makes any byte a valid classification argument
2. It turns each UTF-8 byte into a complete Unicode character

<details><summary>Answer</summary>

It makes any byte a valid classification argument. The cast satisfies the ctype argument requirement. It does not implement Unicode decoding.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/portable-c/7). Save your current draft before restoring or editing, and paste it back when finished. Replace the two bytes 0xc3, 0xa9 with 0x65; expect utf8_bytes=5 ascii_letters=5. Separately replace them with 0x20, 0x31 (space and digit); expect 6 bytes and 4 letters. Which definition of a letter is actually tested?

**Extend the example:** Manual transfer: adapt the example’s precision to a reading of 12.5. Predict the exact reading and the snprintf count (not including the terminating zero). Use Editor tools → Export to save the current draft before replacing main.c with the full source below. Run it, then change value from 12.5 to 0.25 and 1000.5, predicting the full text and count each time. The C locale uses a period; the result must fit the bounded buffer. Restore the original starter if desired or paste the saved draft back. In native Linux or Browser Linux run python3 tools/check_manual_locale.py --compiler gcc from the course root, and repeat with clang. This checker runs all three independent C-locale cases, checks the environment-selected C case and tries de_DE.UTF-8, which is optional. If unavailable, record that result; otherwise record the actual decimal point, display and byte count without assuming the same locale exists or behaves identically in the other runtime. The inline runner is a C17 Wasm environment, not the guest. The locale selection is local to this single program process; the checker does not modify course files or your environment. Keep database interchange formats independent of user display locale.

```c
#include <locale.h>
#include <stdio.h>

int main(void) {
    /* Select a numeric locale before doing any work or starting threads. */
    const char *requested = "C";
    if (setlocale(LC_NUMERIC, requested) == NULL) {
        puts("requested locale unavailable");
        return 0;
    }

    const double value = 12.5;
    char text[32];
    int n = snprintf(text, sizeof text, "reading=%.2f", value);
    if (n < 0 || (size_t)n >= sizeof text) return 1;

    const struct lconv *format = localeconv();
    printf("radix=%s\n", format->decimal_point);
    printf("%s\ncount=%d\n", text, n);
    return 0;
}
```

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read setlocale(3)](../../manuals/setlocale.3.txt) (included) — setlocale - set the current locale
- [Read isspace(3)](../../manuals/isspace.3.txt) (included) — Check which argument values are valid and how locale affects classification.

**Optional further reading (internet required):**

- [C reference: locales](https://en.cppreference.com/w/c/locale.html)

Native source: `native/examples/portable-c-7/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-7 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 33.8 Bounded records and reliable numeric parsing

Parse a bounded decimal field with a stated grammar, range checks, and full consumption. Do not use a conversion’s numeric result as its success indicator.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

This parser accepts a span of 1 to 32 decimal digit bytes (leading zeros allowed), not a NUL-terminated input contract. The caller supplies n readable bytes. It checks every digit, copies to a local 33-byte buffer, terminates it, clears errno, converts with strtoumax in base 10, checks range and exact end pointer, then assigns the uint32_t output. A failed check leaves the previous output unchanged. This decimal field accepts only ASCII digits and checks full consumption; it does not accept a locale-specific decimal separator. Keep this storage grammar distinct from a display format chosen in lesson 7. A rejected field keeps the last accepted value; report the invalid record and obtain corrected input before attempting the conversion again. A retry with unchanged bytes has no reason to produce a different grammatical or range result.

### main.c

```c
#include <errno.h>
#include <inttypes.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

bool parse_id(const char *text, size_t n, uint32_t *out) {
    if (!n || n > 32) return false;
    for (size_t i = 0; i < n; ++i) if (text[i] < '0' || text[i] > '9') return false;
    char buffer[33]; memcpy(buffer, text, n); buffer[n] = 0;
    errno = 0; char *end;
    uintmax_t value = strtoumax(buffer, &end, 10);
    if (errno == ERANGE || end != buffer + n || value > UINT32_MAX) return false;
    *out = (uint32_t)value; return true;
}
int main(void) {
    uint32_t value = 7;
    int maximum = parse_id("4294967295", 10, &value);
    printf("maximum=%d value=%" PRIu32 "\n", maximum, value);
    value = 7;
    int rejected = !parse_id("4294967296", 10, &value);
    printf("overflow_rejected=%d retained=%" PRIu32 "\n", rejected, value);
    value = 7;
    bool sign_ok = parse_id("-1", 2, &value);
    printf("sign_rejected=%d sign_retained=%" PRIu32 "\n", !sign_ok, value);
    return 0;
}
```

**Predict before running:** Before checking, start with output 7. Predict the accepted value for the digit span 0000000012, then whether 4294967296 and an empty span replace it. Which check matters after conversion?

Output:

```text
maximum=1 value=4294967295
overflow_rejected=1 retained=7
sign_rejected=1 sign_retained=7
```

The maximum accepted value is 4294967295. Reset the sentinel before testing 4294967296 and again before testing -1. The second and third calls reject for different reasons while preserving their own sentinel. Conversion and printf are separate statements.

**Watch for:** Atoi cannot distinguish a valid zero from a conversion failure and does not provide a safe overflow policy. Checking errno without checking consumption and the destination range is also incomplete.

**Check:** Starting with output 12, the parser receives 4294967296 as ten digits. What is the result?

1. Accept and wrap to zero
2. Reject and retain 12
3. Accept because every digit is decimal

<details><summary>Answer</summary>

Reject and retain 12. A successful wide conversion can still exceed UINT32_MAX. The output is assigned only after every check succeeds, so it stays 12. Leading zeros alone are accepted; an empty span is not.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/portable-c/8). Save your current draft before restoring or editing, and paste it back when finished. Replace 4294967296 with 0000000001 in the second call; leave the length 10. Run code: overflow_rejected=0 retained=1; sign_rejected=1 sign_retained=7. For an empty span use length 0. Explain the difference between accepted leading zeros and rejected non-digits.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read strtol(3)](../../manuals/strtol.3.txt) (included) — Check endptr, accepted syntax, range errors, and full-input validation.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

Native source: `native/examples/portable-c-8/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-8 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 33.9 Stream errors, EOF, and saved positions

Distinguish EOF from an I/O error, and treat a text-stream position as a saved cookie rather than an arithmetic byte offset.

tmpfile creates a binary update stream in this fixture; fgetpos/fsetpos also provide portable saved-position operations for text streams. Keep fgetc's result in int; EOF can mean exhaustion or read error. After the loop, the lesson checks both feof and ferror before close. A text-mode position may encode stream state rather than a physical byte count, and fpos_t need not be an integer. The write/flush/seek sequence prepares this update stream for reading. When adapting a manual example, identify the stream mode, each saved position and failure indicator before copying the code. A documented example does not remove the need to check I/O and close failures. A clean EOF after the complete expected record is normal; EOF before all declared fields arrive means truncated data. On a documented I/O failure, save the applicable errno before cleanup and decide whether the cause can change. The TinyDB load API returns FILE_IO for open/read/close failures and FILE_FORMAT for truncated or invalid bytes. Its aggregate status does not identify a particular POSIX errno, and its failed load leaves the existing table usable. Correct the source path or repair the input before retrying. If the cause cannot be corrected, report and propagate the failure while keeping the last valid table. A successful load is separate from any storage durability guarantee.

### main.c

```c
#include <stdio.h>
#include <string.h>

int main(void) {
    FILE *file = tmpfile();
    if (!file) return 1;
    int ok = fputs("Ada\nGrace\n", file) >= 0 && fflush(file) == 0 && fseek(file, 0, SEEK_SET) == 0;
    char first[16], second[16], again[16]; fpos_t position;
    if (ok) ok = fgets(first, sizeof first, file) != NULL && fgetpos(file, &position) == 0 && fgets(second, sizeof second, file) != NULL;
    if (ok) ok = fsetpos(file, &position) == 0 && fgets(again, sizeof again, file) != NULL;
    int ch; if (ok) while ((ch = fgetc(file)) != EOF) { }
    if (ok) ok = feof(file) && !ferror(file);
    if (fclose(file) != 0) ok = 0;
    if (!ok) return 1;
    printf("revisited=%d clean_eof=1\n", strcmp(second, again) == 0);
    return 0;
}
```

**Predict before running:** Suppose a record needs exactly four payload bytes. Predict the difference between clean EOF after all four bytes and clean EOF after only three. Which stream indicators separate read error from exhaustion?

Output:

```text
revisited=1 clean_eof=1
```

The first fgets reads Ada. fgetpos saves the position immediately before Grace; a second fgets reads Grace, fsetpos restores the saved position and the third read retrieves the same line. The fgetc loop reaches EOF and explicitly checks both indicators. fclose is checked even after a failed operation.

**Watch for:** Feof predicts nothing about the next read: it is set only after a read reaches EOF. Also, ISO C fseek uses long; very large database files may need a wider, platform-specific seek adapter.

**Check:** The last declared record has four payload bytes, but fgets or fgetc reaches clean EOF after only three. What should a bounded loader do?

1. Accept because feof is true
2. Retry unchanged bytes until EOF clears
3. Reject the truncated record and preserve the previous valid data

<details><summary>Answer</summary>

Reject the truncated record and preserve the previous valid data. Clean EOF after a complete expected record can be normal. Here one declared byte is missing, so the record is incomplete even if ferror is false. Preserve the last valid table, and do not treat fpos_t as a byte count.

</details>

**Try:** Edit the example in Browser Linux.  Save your current draft before restoring or editing, and paste it back when finished. In Browser Linux select native/examples/portable-c-9/main.c. Change Ada\nGrace\n to Ada\nLinus, with no final newline. Run edited source in Linux. Expect revisited=1 clean_eof=1. Explain why both reads can still retrieve the final complete record before the EOF test.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read ferror(3)](../../manuals/ferror.3.txt) (included) — Distinguish a stream error from ordinary end-of-file.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

**Use the documentation (optional):** When a stream read returns EOF, how do you tell ordinary end-of-file from an I/O error?

<details><summary>Compare your answer</summary>

Inspect the stream indicators: feof identifies end-of-file and ferror identifies an error. A returned EOF value alone does not distinguish them.

</details>

Native source: `native/examples/portable-c-9/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-9 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Build portable file and text interfaces in Browser Linux and interpret cross-platform test evidence.

1. Choose Open Browser Linux below and run make check-portability CC=gcc (then CC=clang). Inspect tools/check_portability.py for the exact capability probe, actual lesson checks and independent byte fixtures.
2. Define filename, text-encoding, complete-record framing and error contracts. Compare the supplied byte codec, line strip and numeric parser against independent input/output examples.
3. Run the existing zero- and partial-capacity sinks, then change the partial capacity to four. Explain why a false status does not imply rollback.
4. Read the automated portable and portable-exchange jobs on GitHub Actions. Compare each producer's report and exact artifacts; distinguish local tests from other hosts.
5. Follow printf(3), EXAMPLES and SEE ALSO to setlocale(3) and localeconv(3). Adapt the formatting example in lesson 7; predict the C-locale output and count, and run python3 tools/check_manual_locale.py --compiler gcc and repeat with clang. Record actual locale availability and contrast the formatted display with the byte/decimal storage grammar.
6. Recovery transfer: read native/chapters/portable-c/recovery-contract.c. Predict the three TinyDB load statuses and retained or replaced row for a missing file, a TDB3 row with its final name byte missing, and the corrected complete row. Run make check-portability CC=gcc (then CC=clang) in Browser Linux. The independent caller uses the actual checkpoint 3 table and persistence references in a scratch directory. Expect PASS TinyDB recovery transfer.

### Check your work

- Reject numeric fields and incomplete output as specified and check preserved values separately. Explain a prefix write and the difference between string equality and filesystem identity.
- Report actual compile/link and runtime results rather than assuming the service exists on a particular operating system.
- At ~/work/c-foundry execute make check-portability CC=gcc and CC=clang; note which other producer/consumer fixtures CI verified.
- Explain why MT-Safe locale does not permit concurrent locale changes, and why locale-dependent display is not a portable file format; distinguish observed named-locale behavior from the guaranteed C-locale case.
- Missing gives FILE_IO and truncated gives FILE_FORMAT; both keep ID 7, Keep, score 88. Corrected input gives FILE_OK and replaces it with ID 42, Lin, score 87 even with a stale errno. Explain why EOF after that complete record is expected, why an unchanged truncated record should be rejected, and what must change before a retry. FILE_IO alone cannot establish EBADF or any other specific POSIX error.

Audit command (checks the documented portable target, not every extension):

```sh
make check-portability
```

Chapter workspace command: `make chapter CHAPTER=portable-c`.

Generated from dist/part7.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/portable-c
