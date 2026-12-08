# Shared objects, position-independent code, and exports

Complete Linux example, ready to edit and run in the browser terminal.

## 38.3 Shared objects, position-independent code, and exports

Build an actual shared object on Linux ELF and distinguish link-time symbols from runtime loading.

Compile library code with -fPIC so generated addressing can accommodate relocation; the compiler and target determine actual instructions. Link with -shared and an ELF SONAME of libsample.so.1. The caller still compiles against the public header. Its dynamic executable records required shared object names; the runtime loader locates the shared object using its platform search rules. The lab uses a private $ORIGIN runpath next to the executable, not a globally installed library. nm -D --defined-only lists defined dynamic symbols, while readelf -d shows dynamic metadata. The explicit anonymous ELF version map at native/libraries/sample/exports.txt permits exactly the five public Sample and ABI functions, making every other defined symbol local. Compiler/startup objects can otherwise expose additional symbols on some Linux targets. Static helpers and those implementation symbols are not the API; inspect the dynamic export list instead of assuming toolchain defaults. The experimental version function is added here separately from Sample ownership.

### Build actual ELF files

From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. Use the following commands; the single quotes preserve the literal $ORIGIN for the loader.

```text
mkdir -p .build/library-3
cc -fPIC -c native/examples/building-libraries-3/sample.c -o .build/library-3/sample.o
cc -fPIC -c native/examples/building-libraries-3/version.c -o .build/library-3/version.o
cc -shared -Wl,-soname,libsample.so.1 -Wl,--version-script=native/libraries/sample/exports.txt .build/library-3/sample.o .build/library-3/version.o -o .build/library-3/libsample.so.1
cc native/examples/building-libraries-3/main.c .build/library-3/libsample.so.1 -Wl,-rpath,'$ORIGIN' -o .build/library-3/client
nm -D --defined-only .build/library-3/libsample.so.1
readelf -d .build/library-3/client
.build/library-3/client
```

### main.c

```c
#include "sample.h"
#include <stdio.h>
int main(void) {
    Sample *s = NULL;
    unsigned char value = 0;
    if (!sample_create(2, &s)) return 1;
    Sample *held = s;
    if (sample_create(1, &s) || s != held) {
        if (s != held) sample_free(s);
        sample_free(held);
        return 4;
    }
    if (!sample_set(s, 1, 15) || !sample_get(s, 1, &value)) {
        sample_free(s);
        return 2;
    }
    int rejected = !sample_get(s, 2, &value);
    printf("value=%u rejected=%d retained=%d\n", (unsigned)value,
           rejected, value == 15);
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

**Predict before running:** Predict the output and name the difference between the caller’s static and shared links.

Output:

```text
value=15 rejected=1 retained=1
```

The executable runs against libsample.so.1. Its observable Sample behavior matches the archive despite a different delivery mechanism; the actual dynamic export list is restricted to five public functions by the explicit map.

**Watch for:** Do not assume -fPIC, -shared, ELF or the loader search policy exists in ISO C. No macOS dylib, Windows DLL, or WebAssembly shared loading is verified here.

**Check:** Which evidence establishes that the executable requests a shared object?

1. The filename of sample.c
2. The dynamic section of the actual executable

<details><summary>Answer</summary>

The dynamic section of the actual executable. The ELF dynamic section records a NEEDED dependency; the program run then observes loaded behavior.

</details>

**Try:** Edit the example in Browser Linux.  Change both 15 values to 16. Run the edited source and inspect the same exported dynamic names; changing the data is not an ABI change.

**Extend the example:** Run nm -D --defined-only on the scratch DSO: expect exactly sample_create, sample_set, sample_get, sample_free and sample_abi_version. Compare nm without -D; distinguish undefined external dependencies and local implementation symbols from public exports. The independent checker links a harmless non-public definition, verifies the map hides it, and rejects omission of the map.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

Native source: `native/examples/building-libraries-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=building-libraries-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.
