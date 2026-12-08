# Loading a known local library and refusing errors

Complete Linux example, ready to edit and run in the browser terminal.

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
