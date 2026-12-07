# Versioned distribution and installed consumers

Complete Linux example, ready to edit and run in the browser terminal.

## 38.7 Versioned distribution and installed consumers

A release contains headers, artifacts, metadata and a declared target/compatibility policy.

The staged Linux ELF distribution uses libsample.so.1.0.0 as its release file, libsample.so.1 as its ABI-major/runtime link, and libsample.so as the development link used by -lsample. The ELF SONAME controls the NEEDED name in a linked consumer, independently checked with readelf -d. The explicit Sample export map permits exactly the public entry points in both the direct and staged shared builds. The package version 1.0.0 can change for compatible releases without changing the ABI major. An incompatible ABI requires a distinct SONAME/major and compatible headers; do not overwrite an incompatible major under the old name. Keep source licenses, build instructions, target architecture/OS/compiler assumptions and version policy with a release. Native macOS uses Mach-O/dylib and its own install-name and search rules; Windows typically uses DLL and import libraries or explicit loading; inline WebAssembly in this course is not a native ELF loader. Those environments are distinctions, not verified alternate commands.

### Stage and independently link a persistent consumer

The normal example checks the same contract in a disposable root. The commands below create a persistent local stage and a separately copied consumer that has no source-tree header beside it. The pkg-config flags select only the staged package; the literal local runpath is separate. Inspect the actual consumer NEEDED entry for libsample.so.1 and the library SONAME; other system dependencies may differ by Linux target. The consumer should print abi=1 value=21. The dynamic export list must contain exactly the five named public entry points.

```text
mkdir -p .build/library-7/source .build/library-7/consumer
cp native/examples/building-libraries-7/sample.c native/examples/building-libraries-7/sample.h native/examples/building-libraries-7/version.c native/examples/building-libraries-7/version.h .build/library-7/source/
cp native/examples/building-libraries-7/main.c .build/library-7/consumer/main.c
make -f native/libraries/sample/Makefile SRC=.build/library-7/source BUILD=.build/library-7/objects DESTDIR=.build/library-7/stage PREFIX=/usr install
(
  export PKG_CONFIG_PATH="$PWD/.build/library-7/stage/usr/lib/pkgconfig"
  export PKG_CONFIG_LIBDIR="$PKG_CONFIG_PATH"
  cc -std=c17 -Wall -Wextra -Wpedantic -Werror $(pkg-config --cflags sample) .build/library-7/consumer/main.c $(pkg-config --libs sample) -Wl,-rpath,"$PWD/.build/library-7/stage/usr/lib" -o .build/library-7/consumer/client
)
.build/library-7/consumer/client
ls -l .build/library-7/stage/usr/lib
readelf -d .build/library-7/stage/usr/lib/libsample.so.1.0.0
readelf -d .build/library-7/consumer/client
nm -D --defined-only .build/library-7/stage/usr/lib/libsample.so.1.0.0
```

### main.c

```c
#include "sample.h"
#include "version.h"
#include <stdio.h>
int main(void) {
    if (sample_abi_version() != SAMPLE_ABI) return 1;
    Sample *s = NULL;
    unsigned char value = 0;
    if (!sample_create(2, &s)) return 2;
    Sample *held = s;
    if (sample_create(1, &s) || s != held) {
        if (s != held) sample_free(s);
        sample_free(held);
        return 4;
    }
    if (!sample_set(s, 1, 21) || !sample_get(s, 1, &value)) {
        sample_free(s);
        return 3;
    }
    printf("abi=%u value=%u\n", sample_abi_version(), (unsigned)value);
    sample_free(s);
    return 0;
}
```

### sample.h

```c
#ifndef SAMPLE_H
#define SAMPLE_H
#include <stddef.h>
typedef struct Sample Sample;
/* out points to an initialized Sample * slot. Reject NULL or an occupied
 * slot before allocation; leave it unchanged on failure. Success transfers
 * ownership of the new Sample into an empty (NULL) slot. */
int sample_create(size_t n,Sample **out);
/* A live handle is required. Reject NULL/out-of-range; preserve state. */
int sample_set(Sample *s,size_t i,unsigned char v);
/* On failure, preserve the separately supplied output byte. */
int sample_get(const Sample *s,size_t i,unsigned char *out);
/* Release each owned live Sample exactly once; NULL is allowed. Reset
 * your caller slot to NULL before another create. */
void sample_free(Sample *s);
#endif
```

### sample.c

```c
#include "sample.h"
#include <stdint.h>
#include <stdlib.h>
struct Sample { size_t n; unsigned char data[]; };
int sample_create(size_t n,Sample **out){
    if(!out || *out || n>SIZE_MAX-sizeof(Sample))return 0;
    Sample *s=calloc(1,sizeof *s+n);
    if(!s)return 0;
    s->n=n;
    *out=s;
    return 1;
}
int sample_set(Sample *s,size_t i,unsigned char v){
    if(!s || i>=s->n)return 0;
    s->data[i]=v;
    return 1;
}
int sample_get(const Sample *s,size_t i,unsigned char *out){
    if(!s || !out || i>=s->n)return 0;
    *out=s->data[i];
    return 1;
}
void sample_free(Sample *s){free(s);}
```

### version.h

```c
#ifndef SAMPLE_VERSION_H
#define SAMPLE_VERSION_H
#define SAMPLE_ABI 1u
unsigned sample_abi_version(void);
#endif
```

### version.c

```c
#include "version.h"
#ifndef IMPLEMENTED_ABI
#define IMPLEMENTED_ABI SAMPLE_ABI
#endif
unsigned sample_abi_version(void) { return IMPLEMENTED_ABI; }
```

**Predict before running:** Predict the NEEDED entry and explain why 1.0.1 could have the same SONAME.

Output:

```text
abi=1 value=21
```

The independently linked staged consumer reports the version and value from the local installed library. The checker inspects the real executable NEEDED entry for libsample.so.1.

**Watch for:** A version string, SONAME or successful link does not prove behavioral compatibility, nor does this small release establish cross-platform binary compatibility.

**Check:** Which name should a compatible Linux ELF consumer continue to request?

1. The development symlink libsample.so
2. The ABI-major SONAME libsample.so.1

<details><summary>Answer</summary>

The ABI-major SONAME libsample.so.1. The shared link embeds the SONAME, not a promise about the exact patch-release filename.

</details>

**Try:** Edit the example in Browser Linux.  Run the persistent scratch commands below. Inspect the separate copied public consumer source, the actual SONAME in the staged DSO, and the consumer executable’s NEEDED entry. Explain which file is used at link time and which ABI-major name is requested at runtime.

**Extend the example:** Create a release note describing supported Linux ELF only, source/header requirements, tested compiler versions, a compatible private change and a breaking public change. Use independent installed-caller checks; do not claim universal portability.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

Native source: `native/examples/building-libraries-7/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=building-libraries-7 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.
