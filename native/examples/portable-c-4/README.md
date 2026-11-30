# A portable core and explicit host adapters

Complete Linux example, ready to edit and run in the browser terminal.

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

