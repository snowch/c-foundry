# Static archives, symbols, and link order

Complete Linux example, ready to edit and run in the browser terminal.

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
