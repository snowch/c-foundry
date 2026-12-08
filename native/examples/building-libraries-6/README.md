# Incremental Make builds and staged pkg-config consumption

Complete Linux example, ready to edit and run in the browser terminal.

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
