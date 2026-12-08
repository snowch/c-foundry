# Public headers, private objects, and separate compilation

Complete Linux example, ready to edit and run in the browser terminal.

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
