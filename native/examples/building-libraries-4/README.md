# API, ABI, and compatible private changes

Complete Linux example, ready to edit and run in the browser terminal.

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
