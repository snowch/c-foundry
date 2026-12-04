# Chapter 36: Owned flexible objects and explicit representations

Part 7: Writing portable C. Teaching baseline: C17.

Compose checked dynamically sized objects and explicit representations rather than assuming host packing.

## Outcomes

- Allocate a flexible tail with overflow and failure handling.
- Use memmove for overlap and memcpy for disjoint ranges.
- Encode logical fields explicitly; distinguish byte comparison from object equality.

## 36.1 Flexible array ownership and overlap

A flexible array member is a tail owned by the surrounding allocation.

A struct with a final flexible array member can store variable-length data. sizeof the struct may include padding and excludes the flexible elements; allocate sizeof *sample plus the requested payload only after checking addition. Track the logical length separately. An opaque handle in a public header can conceal this representation so callers use checked operations instead of guessing offsets.

### main.c

```c
#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
struct Sample { size_t n; unsigned char data[]; };
static int make_sample(size_t n,struct Sample **out){
    if(n>SIZE_MAX-sizeof(struct Sample))return 0;
    struct Sample *p=malloc(sizeof *p+n);
    if(!p)return 0;
    p->n=n;
    *out=p;
    return 1;
}
int main(void){
    struct Sample *s=NULL;
    if(!make_sample(4,&s))return 1;
    memcpy(s->data,"abcd",4);
    memmove(s->data+1,s->data,3);
    printf("len=%zu bytes=%.*s\n",s->n,(int)s->n,(const char *)s->data);
    struct Sample *old=s;
    int ok=make_sample(SIZE_MAX,&s);
    printf("overflow=%d retained=%d\n",!ok,s==old);
    free(s);
    s=NULL;
    if(!make_sample(0,&s))return 2;
    printf("empty=%zu\n",s->n);
    free(s);
    return 0;
}
```

**Predict before running:** Name the bytes after the overlapping move and the state of s after the rejected size.

Output:

```text
len=4 bytes=aabc
overflow=1 retained=1
empty=0
```

Only the requested four bytes are initialized, then memmove shifts the first three one position to the right. The overflow check runs before malloc and leaves the old handle untouched. An empty handle has no accessible payload.

**Watch for:** Do not assume padding or flexible-array offsets are file-layout constants. Do not read the empty tail or treat the four bytes as a null-terminated string. The bounded precision prints only initialized characters. A failed allocation must not overwrite a live handle.

**Check:** Why use memmove for shifting this payload?

1. Because it accepts overlapping regions
2. Because memcpy always allocates a second array
3. Because it creates a null terminator

<details><summary>Answer</summary>

Because it accepts overlapping regions. memmove has defined overlapping-copy semantics; memcpy requires nonoverlap.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/advanced-objects/1). Change the four input bytes to "wxyz". Predict wwxy, retained handle, and empty=0.

**Extend the example:** The independent native checker also tests an injected allocation failure without requiring the host to run out of memory.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read memcpy(3)](../../manuals/memcpy.3.txt) (included) — Check byte counts, valid object ranges, and the non-overlap requirement.
- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — Check allocation failure and which values in newly allocated storage are initialized.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

**Use the documentation (optional):** Which copy operation permits overlap?

<details><summary>Compare your answer</summary>

memmove permits overlap; memcpy requires disjoint regions.

</details>

Native source: `native/examples/advanced-objects-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=advanced-objects-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 36.2 Bit-fields, initialization and byte encoding

Object representation and logical field equality are different contracts.

Designated initializers name the fields. Bit-fields may save space but the allocation order, padding and signed plain-int bit-field behavior depend on implementation. Serialize explicit, bounded byte values instead of copying the raw struct. memset assigns a byte pattern; it is not general numeric assignment. memcmp compares the supplied bytes lexicographically as unsigned-char values, including padding if the supplied range contains it. This is not logical field equality; avoid relying on padding.

### main.c

```c
#include <stdio.h>
#include <string.h>
struct Flags { unsigned ready:1; unsigned level:3; };
static void encode(struct Flags f,unsigned char bytes[2]){
    bytes[0]=(unsigned char)f.ready;
    bytes[1]=(unsigned char)f.level;
}
int main(void){
    struct Flags f={.level=5,.ready=1};
    unsigned char a[2],b[2],blank[2];
    encode(f,a);
    memcpy(b,a,sizeof b);
    memset(blank,0,sizeof blank);
    printf("encoded=%u,%u copy_equal=%d zero=%u,%u\n",
           (unsigned)a[0],(unsigned)a[1],memcmp(a,b,2)==0,
           (unsigned)blank[0],(unsigned)blank[1]);
    b[1]=0;
    printf("after_edit_equal=%d\n",memcmp(a,b,2)==0);
    return 0;
}
```

**Predict before running:** Predict the encoded values and the two equality results.

Output:

```text
encoded=1,5 copy_equal=1 zero=0,0
after_edit_equal=0
```

The encoded representation contains exactly two unsigned-char values; the copied array matches those two values. Setting b[1] to zero changes the copy, not the original. No byte of the struct representation is inspected.

**Watch for:** Do not compare uninitialized padding or persist bit-field storage as a portable protocol. A zero-filled byte array is useful for this explicit encoding; do not assume an all-zero object representation is a null pointer or a floating-point zero.

**Check:** Which representation is suitable for this documented two-field encoding?

1. Raw struct bytes including padding
2. Two explicit unsigned-char values
3. The compiler's bit-field packing

<details><summary>Answer</summary>

Two explicit unsigned-char values. Explicit values make the data contract independent of struct packing.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/advanced-objects/2). Change .level=5 to .level=3. Predict encoded=1,3; both equality results remain the same.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — Check allocation failure and which values in newly allocated storage are initialized.
- [Read memcpy(3)](../../manuals/memcpy.3.txt) (included) — Check byte counts, valid object ranges, and the non-overlap requirement.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

Native source: `native/examples/advanced-objects-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=advanced-objects-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Keep an owned payload and its portable representation consistent across success/rejection.

1. Run both original and edited examples.
2. Trace overflow retention and zero-length ownership.
3. Compare explicit encoded values and copy equality.

### Check your work

- No invalid access or allocation-size overflow.
- The oracle checks each byte, not raw struct padding.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=advanced-objects-1
```

Chapter workspace command: `make chapter CHAPTER=advanced-objects`.

Generated from dist/part7.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/advanced-objects
