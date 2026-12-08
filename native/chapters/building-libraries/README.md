# Chapter 38: Building and distributing C libraries

Part 7: Writing portable C. Teaching baseline: C17.

Build a reusable C library rather than a second program. Reuse and explicitly strengthen the ownership contract of the opaque Sample from Typed interfaces and composition to inspect separate translation units, archives, shared ELF libraries, ABI and explicit loading. Then distribute a staged package and apply the same public/private boundary to your actual TinyDB table/query modules. These commands require the supported Linux ELF compiler/linker and POSIX loader in Browser Linux or a native Linux host; no inline WebAssembly or non-Linux binary compatibility is claimed.

## Outcomes

- Separate a public header, private representation and independent caller; compile each translation unit and inspect real symbols.
- Build a static archive and position-independent ELF shared object; explain link order, exported symbols and runtime search.
- Distinguish API from ABI and test an old caller with a compatible private change; refuse known local loader failures before using the interface.
- Stage an install with declared dependencies, pkg-config metadata and a SONAME; link an installed consumer independently.
- Package your already-owned TinyDB table/query implementation as an opaque library and check its copied result, status, ownership and failure contracts using a separate caller.

## 38.1 Public headers, private objects, and separate compilation

A library is reusable compiled code with a public contract, not a second main function. Revisit the opaque Sample from Chapter 37 as a strengthened library boundary, now built separately from its caller.

The original Chapter 37 interface is reused. In this chapter, sample.h additionally documents an initialized empty owner slot and explicit occupied-slot rejection; sample_create checks it before allocating. The public header declares an incomplete Sample type and typed calls; sample.c privately defines its flexible-array representation. The caller can hold Sample * but cannot compute sizeof(Sample), allocate its own representation, or reach data. A translation unit is each C source after preprocessing and its included headers. Compile the caller and implementation separately using -c; undefined references in the caller object are normal until linking. The compiler checks only declarations visible in that unit; both sides must include the same public header. The linker resolves compatible symbol names but cannot establish the whole C contract. A successful link is not proof that ownership or behavior is correct.

### Make separate objects

From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. The lesson command builds and links in a fresh scratch directory. To see both stages yourself, use the explicit commands below.

```text
mkdir -p .build/library-1
cc -std=c17 -Wall -Wextra -Wpedantic -Werror -c native/examples/building-libraries-1/main.c -o .build/library-1/client.o
cc -std=c17 -Wall -Wextra -Wpedantic -Werror -c native/examples/building-libraries-1/sample.c -o .build/library-1/sample.o
cc .build/library-1/client.o .build/library-1/sample.o -o .build/library-1/client
.build/library-1/client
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
    if (!sample_set(s, 1, 9) || !sample_get(s, 1, &value)) {
        sample_free(s);
        return 2;
    }
    int rejected = !sample_get(s, 2, &value);
    printf("value=%u rejected=%d retained=%d\n", (unsigned)value,
           rejected, value == 9);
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

**Predict before running:** Predict value, rejected and retained before linking. Would sizeof(Sample) compile in the caller? Will create into the occupied slot allocate or replace the handle?

Output:

```text
value=9 rejected=1 retained=1
```

The caller initializes its handle slot to NULL, creates two zero-initialized bytes, and proves that a second create into the occupied slot is rejected without replacing its owner. It then assigns index 1 and reads it. Index 2 is out of range, so sample_get returns false and does not change value. The caller releases the one handle exactly once.

**Watch for:** Do not include sample.c in main.c, duplicate the struct in the client, or use a value after sample_free. The diagnostic for an incomplete type is compile-only. Do not pass an uninitialized slot or overwrite a live owner; reject an occupied slot rather than leak the allocation.

**Check:** Which object knows the layout of Sample?

1. Only the private implementation translation unit
2. Every source including sample.h

<details><summary>Answer</summary>

Only the private implementation translation unit. The header declares an incomplete type; the implementation supplies its private definition.

</details>

**Try:** Edit the example in Browser Linux.  Change the two occurrences of 9 in main.c to 7. Run make example EXAMPLE=building-libraries-1 RUN_ONLY=1 and predict value=7 rejected=1 retained=1.

**Extend the example:** Create a separate scratch caller including sample.h and containing sizeof(Sample). Compile it with -c only; retain the diagnostic rather than attempting execution. The independent allocation probe checks rejection before allocation and exact releases for the new chapter copies.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

Native source: `native/examples/building-libraries-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=building-libraries-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 38.2 Static archives, symbols, and link order

An archive collects object files for link-time selection; it is not an executable.

ar rcs creates or updates a static archive with an index. nm lists symbol names and kinds: U marks an undefined reference; T commonly identifies a global text symbol in these ELF objects. The ordinary GNU-compatible one-pass archive search needs unresolved caller references before the archive is visited. Compile without linking, archive sample.o, then link client.o followed by libsample.a. This copies needed member code into the resulting executable; it does not mean every platform dependency is static. The checker also tries the reversed order with the ordinary linker and requires a link diagnostic on the tested toolchain.

### Inspect actual archive

From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. Build in a separate directory, then inspect the archive and link the caller.

```text
mkdir -p .build/library-2
cc -c native/examples/building-libraries-2/sample.c -o .build/library-2/sample.o
cc -c native/examples/building-libraries-2/main.c -o .build/library-2/client.o
ar rcs .build/library-2/libsample.a .build/library-2/sample.o
ar t .build/library-2/libsample.a
nm .build/library-2/client.o .build/library-2/libsample.a
cc .build/library-2/client.o .build/library-2/libsample.a -o .build/library-2/client
.build/library-2/client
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
    if (!sample_set(s, 1, 12) || !sample_get(s, 1, &value)) {
        sample_free(s);
        return 2;
    }
    int rejected = !sample_get(s, 2, &value);
    printf("value=%u rejected=%d retained=%d\n", (unsigned)value,
           rejected, value == 12);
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

**Predict before running:** Predict which object has undefined sample_get and which defines it.

Output:

```text
value=12 rejected=1 retained=1
```

The same separately built Sample is linked from libsample.a, not from sample.c. Its public operation preserves the output on a rejected index.

**Watch for:** Do not treat archive member order, symbol names or one linker’s search algorithm as ISO C rules. An ordinary static archive link is not automatically a fully static executable.

**Check:** Why put client.o before libsample.a in this GNU-compatible link?

1. The archive is searched for preceding unresolved references
2. The header is only read after the archive

<details><summary>Answer</summary>

The archive is searched for preceding unresolved references. The client introduces its references before the archive is searched.

</details>

**Try:** Edit the example in Browser Linux.  Reverse only the linker arguments in the scratch commands. Record whether your linker rejects the link; repair the order. Do not run a failed output.

**Extend the example:** Change both 12 values to 13 and use Run edited source in Linux or make example EXAMPLE=building-libraries-2 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

Native source: `native/examples/building-libraries-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=building-libraries-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## 38.4 API, ABI, and compatible private changes

Source compatibility and binary compatibility are related but different contracts.

An API describes source-visible declarations, status, lifetime and behavior. An ABI also includes calling convention, target object representation, symbol names and their linkage. Keep the public Sample declarations and calling signatures unchanged. sample_v2.c changes only the private allocation layout, adding a private_tag before the flexible data. Both versions compute allocation size using their own definition, and the caller never uses sizeof or accesses the fields. The lab links a caller once, runs it, replaces only the shared library with the compatible private implementation, and runs the exact same caller again. The separate version function is an application-level major check; it is not comprehensive proof of ABI compatibility. Rebuilding the caller would conceal this specific binary-compatibility test.

### Test old client against both builds

From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. The command compiles the caller once, links it once, builds the original DSO and then the changed private DSO at the same private path. It checks that the two executions match.

```text
make example EXAMPLE=building-libraries-4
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
    if (!sample_set(s, 1, 9) || !sample_get(s, 1, &value)) {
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

### sample_v2.c

```c
#include "sample.h"
#include <stdint.h>
#include <stdlib.h>
struct Sample { size_t n; unsigned private_tag; unsigned char data[]; };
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

**Predict before running:** Predict whether the caller needs to know the new private field.

Output:

```text
abi=1 value=9
```

The old executable observes the same ABI version and value after the library replacement. The hidden representation has changed, but the public contract, calling signatures and tested behavior have not.

**Watch for:** Do not test ABI breaks by calling an incompatible signature or loading an object with an incompatible representation. A changed public struct, calling convention, ownership rule or status meaning can break clients even with the same symbol name.

**Check:** What is deliberately not rebuilt for this comparison?

1. The private library
2. The already linked caller

<details><summary>Answer</summary>

The already linked caller. Keeping exactly the old caller tests binary reuse on this target.

</details>

**Try:** Edit the example in Browser Linux.  Change the client’s sample_set value 9 to 11; run the edited example and verify both private implementations print abi=1 value=11.

**Extend the example:** Explain which change would require a new ABI major. Write a compile-only check that sizeof(Sample) is unavailable; never call with a deliberately incompatible signature.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

Native source: `native/examples/building-libraries-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=building-libraries-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 38.5 Loading a known local library and refusing errors

Explicit loading changes when a library is acquired and when the caller must validate its interface.

On supported Linux/POSIX, dlopen acquires a handle to a known library built in this lab, with RTLD_NOW for immediate relocation checks and RTLD_LOCAL to avoid exporting its symbols globally. dlsym supplies a symbol address; clear dlerror before lookup and check its result after lookup. A null address alone is not a complete dlsym error test. POSIX defines converting the returned address to the appropriate function-pointer type; GNU-compatible __extension__ marks this single non-ISO-C expression. Call only the documented unsigned(void) version function. Reject a different ABI major before using other API calls. dlclose releases the acquired handle; no function pointer may be used after release. The filename comes from the private workshop path, never a search of unknown plugins.

### Load the owned fixture

From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. The lab compiles the library and the loader separately, links the loader with -ldl on Linux, and passes an exact temporary library pathname.

```text
make example EXAMPLE=building-libraries-5
```

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <dlfcn.h>
#include <stdio.h>
#include <string.h>
#include "version.h"

typedef unsigned (*VersionFn)(void);
int main(int argc, char **argv) {
    if (argc != 2 && argc != 3) return 2;
    /* The caller supplies the exact path to the library built in this lab. */
    void *handle = dlopen(argv[1], RTLD_NOW | RTLD_LOCAL);
    if (!handle) { fprintf(stderr, "open refused: %s\n", dlerror()); return 3; }
    int status = 4;
    (void)dlerror(); /* clear previous error before symbol lookup */
    const char *symbol = argc == 3 ? "sample_missing" : "sample_abi_version";
    void *raw = dlsym(handle, symbol);
    const char *error = dlerror();
    if (error || !raw) {
        fputs("symbol refused\n", stderr);
        goto done;
    }
    /* POSIX specifies this conversion; GNU-compatible __extension__
       suppresses the ISO C pedantic diagnostic for this one expression. */
    VersionFn version = __extension__ (VersionFn)raw;
    unsigned abi = version();
    if (abi != SAMPLE_ABI) {
        fprintf(stderr, "ABI refused: %u\n", abi);
        status = 5;
        goto done;
    }
    printf("loaded ABI %u\n", abi);
    status = 0;
done:
    if (dlclose(handle) != 0) return 6;
    return status;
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

**Predict before running:** Predict which stage rejects a library with no requested symbol and which rejects a returned major of 2.

Output:

```text
loaded ABI 1
```

The lab builds the known local library, then runs a standalone loader with its exact full pathname. The version symbol is found with its documented type and reports 1, and the handle is released.

**Watch for:** Never load arbitrary untrusted libraries; loading may execute their initialization code. A major-version check is not sandboxing or proof of every contract. POSIX dlfcn is not part of ISO C or the inline WebAssembly runner.

**Check:** When can the caller invoke the typed version function?

1. Immediately after dlopen, without lookup
2. Only after checked lookup for its documented symbol and type

<details><summary>Answer</summary>

Only after checked lookup for its documented symbol and type. The handle itself is not the function pointer; the symbol may be absent.

</details>

**Try:** Edit the example in Browser Linux.  Edit version.c to return 2 instead of IMPLEMENTED_ABI. Run make example EXAMPLE=building-libraries-5 RUN_ONLY=1 and observe a refused ABI plus a nonzero status; restore the edit.

**Extend the example:** Run the independent checker to observe missing-file, missing-symbol and wrong-major refusal without invoking any wrong-signature call. The caller closes every successfully acquired handle.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

Native source: `native/examples/building-libraries-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=building-libraries-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 38.6 Incremental Make builds and staged pkg-config consumption

A reproducible library build declares input dependencies and supplies consumers with public build flags.

Inspect native/libraries/sample/Makefile in the prepared source tree. It declares both source and public-header prerequisites for separate objects; changing a header must rebuild dependent objects. The pattern uses a private output directory, an order-only directory prerequisite, ar for the static artifact and a shared link for the shared artifact with the explicit export map as an additional link dependency. install uses DESTDIR to stage public headers and library files under a temporary local root, not system directories. A sample.pc file records package version, include flags and link flags. pkg-config (or pkgconf) resolves the staged package; it is build-time metadata, not runtime loading configuration. The lesson copies the consumer away from the library source tree and compiles it with the staged flags; the runpath is specified separately. The Makefile is intentionally modest: two explicit object rules, not a production dependency discovery system.

### Stage and query metadata

The normal example runs a full temporary stage/consumer build. The commands below create a separate editable source copy and persistent scratch metadata. On ordinary filesystems, the one-second sleep makes the copied header newer than its object.

```text
mkdir -p .build/library-6/source
cp native/examples/building-libraries-6/sample.c native/examples/building-libraries-6/sample.h native/examples/building-libraries-6/version.c native/examples/building-libraries-6/version.h native/examples/building-libraries-6/main.c .build/library-6/source/
make -f native/libraries/sample/Makefile SRC=.build/library-6/source BUILD=.build/library-6/objects DESTDIR=.build/library-6/stage PREFIX=/usr install
make -f native/libraries/sample/Makefile SRC=.build/library-6/source BUILD=.build/library-6/objects all
sleep 1
touch .build/library-6/source/sample.h
make -f native/libraries/sample/Makefile SRC=.build/library-6/source BUILD=.build/library-6/objects all
PKG_CONFIG_PATH="$PWD/.build/library-6/stage/usr/lib/pkgconfig" pkg-config --modversion sample
PKG_CONFIG_PATH="$PWD/.build/library-6/stage/usr/lib/pkgconfig" pkg-config --cflags --libs sample
make example EXAMPLE=building-libraries-6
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
    if (!sample_set(s, 1, 18) || !sample_get(s, 1, &value)) {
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

**Predict before running:** Predict whether changing sample.h should rebuild sample.o. Does changing main.c need to rebuild the library archive?

Output:

```text
abi=1 value=18
```

The independent consumer has only the installed public headers and the library flags returned by pkg-config. The staged DSO is resolved at runtime using its separate runpath.

**Watch for:** Do not put private source headers or absolute developer-machine paths in an installed public interface. Do not run sudo or install files into the real system as part of this exercise.

**Check:** What does pkg-config --libs sample provide?

1. Linker flags, not a promise about runtime loader paths
2. A copy of each required shared object

<details><summary>Answer</summary>

Linker flags, not a promise about runtime loader paths. The metadata supplies build flags; runtime search is a separate matter.

</details>

**Try:** Edit the example in Browser Linux.  Inspect native/libraries/sample/Makefile. The scratch commands below copy the complete source before any edits. Run make twice and compare whether the object recipes rerun. Touch only the copied sample.h, rerun, and inspect which object is rebuilt; keep all original and learner project files unchanged.

**Extend the example:** Change the sample_set argument 18 to 19 and run the stage/consumer example again; confirm the installed package version stays 1.0.0.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

Native source: `native/examples/building-libraries-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=building-libraries-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## 38.8 Package your TinyDB table and query modules

Apply the library boundary to the actual TinyDB checkpoint 1 owned table and checkpoint 2 parser/executor that you already built.

This worked comparison builds the separate reference table.c and query.c plus the complete wrapper shown below; it does not test your learner checkpoints. Open requires an initialized empty handle slot; a NULL or occupied slot is rejected before allocation without replacing its live owner. The wrapper owns an initialized DbTable behind TinyDbKit, parses each supported statement via db_parse, delegates INSERT and SELECT via db_execute, maps private statuses to stable public constants and copies a selected row only when all output pointers and capacity meet the contract. A missing/invalid/short-buffer result leaves every caller output unchanged. The client includes only tinydbkit.h; neither DbTable nor DbQuery escapes. The ELF export map restricts dynamic symbols to the four kit entry points. This is a bounded in-memory library, not full SQL, a persistence format, or a later database service. Now implement the separate learner wrapper in native/libraries/tinydb/tinydbkit.c and actually link your own unchanged CP1 and CP2 learner modules. No later checkpoint is required.

### Reference comparison

From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. These reference modules are used only in the worked example.

```text
make example EXAMPLE=building-libraries-8
```

### Actual learner build

First check your own prior table and query modules; then edit the wrapper and run the independent caller. No references are selected by --learner.

```text
make project PROJECT=tinydb
make project PROJECT=tinydb-query
python3 tools/library_lab.py --learner --compiler gcc
python3 tools/library_lab.py --learner --compiler gcc --static
```

### Run a different public-only caller

Copy the separate transfer example, edit its row and expected values, and execute your caller against your own installed-in-scratch learner library. This experiment never replaces contract.c or its mandatory check. Use the Browser Linux terminal for these scratch commands.

```text
mkdir -p .build
cp native/libraries/tinydb/transfer.c .build/library-custom.c
python3 tools/library_lab.py --learner --caller .build/library-custom.c --compiler gcc
python3 tools/library_lab.py --learner --compiler gcc
```

### main.c

```c
#include "tinydbkit.h"
#include <stdio.h>
#include <string.h>

int main(void) {
    if (tinydbkit_abi() != TINYDBKIT_ABI) return 1;
    TinyDbKit *db = NULL;
    if (tinydbkit_open(&db) != TINYDBKIT_OK) return 2;
    int id = -1, score = -1, exit_code = 3;
    char name[32] = "untouched";
    if (tinydbkit_statement(db, "INSERT INTO people VALUES (8, 'Lin', 10);",
                             NULL, NULL, 0, NULL) != TINYDBKIT_OK) goto done;
    if (tinydbkit_statement(db, "SELECT * FROM people WHERE id = 8;",
                             &id, name, sizeof name, &score) != TINYDBKIT_OK) goto done;
    printf("id=%d name=%s score=%d\n", id, name, score);
    if (tinydbkit_statement(db, "SELECT * FROM people WHERE id = 99;",
                             &id, name, sizeof name, &score) != TINYDBKIT_MISSING) goto done;
    printf("missing retained=%d\n", id == 8 && score == 10 && strcmp(name, "Lin") == 0);
    exit_code = 0;
done:
    tinydbkit_close(db);
    return exit_code;
}
```

### tinydbkit.h

```c
#ifndef TINYDBKIT_H
#define TINYDBKIT_H
#include <stddef.h>
#ifdef __cplusplus
extern "C" {
#endif

/* Public ABI major on the supported Linux ELF target only. */
#define TINYDBKIT_ABI 1u
typedef struct TinyDbKit TinyDbKit;
enum {
    TINYDBKIT_OK = 0, TINYDBKIT_INVALID = 1, TINYDBKIT_DUPLICATE = 2,
    TINYDBKIT_FULL = 3, TINYDBKIT_MISSING = 4, TINYDBKIT_NOMEM = 5
};
unsigned tinydbkit_abi(void);
/* out must point to an initialized handle slot. A NULL out or an
 * occupied slot is rejected with TINYDBKIT_INVALID, before allocation.
 * On any failure, preserve *out. On success into an empty (NULL) slot,
 * caller owns the handle; release it exactly once with tinydbkit_close. */
int tinydbkit_open(TinyDbKit **out);
/* INSERT leaves all output pointers/objects untouched (NULL allowed).
 * SELECT requires separate nonoverlapping caller-owned id, name, score;
 * name_capacity is the size in bytes of the provided name buffer.
 * Every failed operation preserves table and outputs. */
int tinydbkit_statement(TinyDbKit *db, const char *statement,
                        int *id, char *name, size_t name_capacity, int *score);
/* Accepts NULL; release exactly once per successful open. Reset your
 * caller handle slot to NULL before using it for another open. */
void tinydbkit_close(TinyDbKit *db);
#ifdef __cplusplus
}
#endif
#endif
```

### tinydbkit.c

```c
#include "tinydbkit.h"
#include "query.h"
#include <stdlib.h>
#include <string.h>

struct TinyDbKit { DbTable table; };

static int public_status(DbStatus status) {
    switch (status) {
        case DB_OK: return TINYDBKIT_OK;
        case DB_INVALID: return TINYDBKIT_INVALID;
        case DB_DUPLICATE: return TINYDBKIT_DUPLICATE;
        case DB_FULL: return TINYDBKIT_FULL;
        case DB_NOT_FOUND: return TINYDBKIT_MISSING;
    }
    return TINYDBKIT_INVALID;
}
unsigned tinydbkit_abi(void) { return TINYDBKIT_ABI; }
int tinydbkit_open(TinyDbKit **out) {
    if (!out || *out) return TINYDBKIT_INVALID;
    TinyDbKit *db = malloc(sizeof *db);
    if (!db) return TINYDBKIT_NOMEM;
    db_init(&db->table);
    *out = db;
    return TINYDBKIT_OK;
}
int tinydbkit_statement(TinyDbKit *db, const char *statement,
                        int *id, char *name, size_t name_capacity, int *score) {
    if (!db || !statement) return TINYDBKIT_INVALID;
    DbQuery q;
    DbStatus status = db_parse(statement, &q);
    if (status != DB_OK) return public_status(status);
    if (q.kind == QUERY_INSERT)
        return public_status(db_execute(&db->table, &q, NULL));
    if (q.kind != QUERY_SELECT || !id || !name || !score)
        return TINYDBKIT_INVALID;
    DbRow row;
    status = db_execute(&db->table, &q, &row);
    if (status != DB_OK) return public_status(status);
    size_t bytes = strlen(row.name) + 1;
    if (bytes > name_capacity) return TINYDBKIT_INVALID;
    memcpy(name, row.name, bytes);
    *id = row.id;
    *score = row.score;
    return TINYDBKIT_OK;
}
void tinydbkit_close(TinyDbKit *db) { free(db); }
```

**Predict before running:** Predict the selected row and whether a subsequent missing lookup changes it.

Output:

```text
id=8 name=Lin score=10
missing retained=1
```

The separate public caller inserts Lin, selects a copied row and then attempts a missing lookup. The last successful output stays intact; the caller closes the owned handle. Reference comparison is distinct from the learner contract.

**Watch for:** Do not substitute reference table/query sources for your own when checking learner mode; do not copy a DbTable layout into the public header. Never expose a pointer into a row owned by the library.

**Check:** What must a failed SELECT preserve?

1. Only the table; output may be partially overwritten
2. The table and all caller-owned output objects

<details><summary>Answer</summary>

The table and all caller-owned output objects. Stage a private row, validate the capacity and only then copy public result fields.

</details>

**Try:** Edit the example in Browser Linux.  Run make example EXAMPLE=building-libraries-8 for the reference comparison. Edit main.c to select ID 9 instead of 99 only in the missing lookup, predict unchanged output, and run with RUN_ONLY=1.

**Extend the example:** Complete the actual learner practice below, then create a separate public-only caller from the transfer.c template, choose a different row and predict its output. Run it with --learner --caller .build/library-custom.c after the mandatory fixed caller passes. The custom run is a separate transfer experiment, never the independent acceptance check.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

**Use the documentation (optional):** Who owns the returned TinyDbKit handle and selected name copy?

<details><summary>Compare your answer</summary>

The caller releases the successfully allocated handle through tinydbkit_close; the selected name is copied into separate caller-owned storage.

</details>

Native source: `native/examples/building-libraries-8/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=building-libraries-8 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Build and distribute your own TinyDB reusable library using your already-owned checkpoint 1 and 2 modules.

1. Run make project PROJECT=tinydb and make project PROJECT=tinydb-query with your actual learner modules under native/projects/tinydb. Keep table.c and query.c unchanged; resolve prerequisite failures before proceeding.
2. Edit native/libraries/tinydb/tinydbkit.c (not its .reference copy). Implement open (reject NULL or occupied initialized slot before allocation), statement and close with the public ownership and output contract in tinydbkit.h. Map every private status, stage SELECT through a private DbRow, validate output capacity, and publish only after success. INSERT must preserve outputs, even if they are non-null. The fixed allocation adapter checks malloc or calloc and free in your actual wrapper; use those standard allocation functions.
3. Run python3 tools/library_lab.py --learner --compiler gcc and repeat with --static. The checker independently compiles the public client from a scratch include directory and builds your actual CP1/CP2 modules and wrapper; no reference file replaces them.
4. Repeat using --compiler clang if present. Copy native/libraries/tinydb/transfer.c to .build/library-custom.c, change Ada/42 to Lin/17 and update the separate predicted result. Run python3 tools/library_lab.py --learner --caller .build/library-custom.c --compiler gcc. The custom caller tests two independent handles and copied output after close; it does not replace contract.c or its fixed acceptance command.
5. Inspect the Sample staged install in lessons 6–7 and write a release note for your kit: public header, ABI major and statuses, bounded in-memory grammar, output ownership, toolchain and actual results. Export your edited wrapper with export_file and your complete work archive.

### Check your work

- The original learner wrapper is intentionally incomplete. --learner must pass only after your implementation and prior modules meet the independent caller; --reference is a separate comparison. The independent controlled allocator also verifies NOMEM preserves an empty output slot and exactly two successful allocations are released.
- The shared build exports exactly tinydbkit_abi, tinydbkit_open, tinydbkit_statement and tinydbkit_close; no DbTable or query internals appear in the dynamic export list.
- Independent callers check two handles, occupied-slot rejection without replacing the owner, explicit null arguments, copied row ownership, rejected short buffer, duplicate and full precedence, missing/error output retention and exact status. Both archive and shared links must work.
- Explain why ABI and package versions are related but not interchangeable; identify the Linux ELF target and report actual compiler observations rather than claiming other systems.

Audit command (checks the documented portable target, not every extension):

```sh
python3 tools/library_lab.py --learner --compiler gcc
```

Chapter workspace command: `make chapter CHAPTER=building-libraries`.

Generated from dist/part7.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/building-libraries
