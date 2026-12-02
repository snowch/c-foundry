# Chapter 7: Dynamic memory and ownership

Part 2: Understand memory and practical C. Teaching baseline: C17.

Allocate storage, keep track of who releases it and handle failed requests. Use array bounds, pointer arguments and string terminators from the previous chapters to build growable buffers. Connect allocation lifetime and ownership to the process address space in the machine model. Distinguish C object storage and lifetime from the separate teaching model of page-table translation and TLB state.

## Outcomes

- Use malloc, calloc, realloc, and free with a clear owner.
- Reject overflowing sizes and handle deterministic failure paths.
- Build a growable array and understand the matching string-builder pattern.
- Distinguish a C pointer and allocated object from a virtual page, physical frame and page-table mapping.

## 7.1 Stack storage and heap allocation

An ordinary local array has automatic storage, so its lifetime ends when execution leaves its block. Use dynamic allocation when the lifetime needs to continue until an explicit release. A host virtual mapping provides byte storage; its existence alone does not establish the lifetime of a C object.

`malloc` requests a number of bytes. It returns NULL on failure. Here `count * sizeof *values` computes space for count ints. The storage starts with indeterminate contents. The program checks for failure, writes each element before reading it and calls free after the final access. The owner is the code responsible for that release. The pointer variable and the allocated object have different lifetimes. On a typical OS, an address used by the process is virtual. An allocator may reuse existing mapped storage. [Follow virtual address translation](https://snowch.github.io/c-foundry/#/architecture/virtual) after the original example; the model maps invented addresses independently of this C program.

### Scope entry and object lifetime

An ordinary automatic local object cannot be used after its lifetime ends.

On entry to its associated block, an ordinary non-VLA automatic object’s lifetime begins. Its name follows C scope rules, and a value must be initialized before it is read. Leaving the block ends that object’s lifetime. Keeping a pointer does not extend it.

This models non-VLA automatic objects, not a required physical stack layout. Static and allocated storage have different lifetime rules.

### main.c

```c
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    size_t count = 5;
    int *values = malloc(count * sizeof *values);
    if (values == NULL) return 1;
    int total = 0;
    for (size_t i = 0; i < count; i++) {
        values[i] = (int)i + 1;
        total += values[i];
    }
    printf("%d\n", total);
    free(values);
    return 0;
}
```

**Predict before running:** What can the program still print if it releases the allocation after summing the elements?

Output:

```text
15
```

The program asks for space for five ints, then fills them with 1 through 5 and adds them to total. printf reads total. free ends the allocation’s lifetime after the loop is done with it. The local pointer variable has its own lifetime.

**Watch for:** A pointer to an ordinary local array loses its valid target when execution leaves the array’s block. An allocated object has a separate lifetime, so its owner must release it.

**Check:** Does malloc initialize every int to zero?

1. Yes
2. No

<details><summary>Answer</summary>

No. The bytes have indeterminate contents until you establish values in them.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/allocation/1). In main.c, move free(values); to immediately before printf, after the loop. Predict the result. Choose Run code and check Console. Explain which object printf reads after the allocation is released.

**Extend the example:** With free above printf, change count from 5 to 3. Predict the new total, run and explain why no array access happens after free.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory

**Optional further reading (internet required):**

- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

Native source: `native/examples/allocation-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=allocation-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 7.2 malloc, calloc, realloc, and free

Use calloc to allocate and zero the bytes of an array. Use realloc to request a new size and keep a live pointer until you know whether the request succeeded. A successful reallocation may move an object; the translation model does not predict allocator decisions.

For a nonzero size, `realloc` preserves the earlier contents up to the smaller of the old and new sizes on success. The returned pointer identifies the replacement allocation. Use that pointer for future access, even if the allocation stayed at the same address. On failure the original allocation stays live. Save the result in a temporary pointer to keep both outcomes usable. Whether realloc returns a different address or the same one, C lifetime and ownership rules apply. A changed pointer value does not tell you which physical frame backs the replacement.

### main.c

```c
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int *values = calloc(3, sizeof *values);
    if (!values) return 1;
    printf("first=%d\n", values[0]);
    int *grown = realloc(values, 6 * sizeof *values);
    if (!grown) { free(values); return 1; }
    values = grown;
    for (int i = 3; i < 6; i++) values[i] = i + 1;
    printf("last=%d\n", values[5]);
    free(values);
    return 0;
}
```

**Predict before running:** What are the first value before growth and the last value after the loop on a successful run?

Output:

```text
first=0
last=6
```

calloc gives the three ints an initial value of zero. When growth succeeds, values is updated to the replacement allocation, and the loop initializes the newly added indexes 3, 4 and 5. Console prints first=0 and last=6. If realloc fails, the original storage remains live. The failure branch releases it and returns 1.

### Save the result before replacing values

For a nonzero size, the result decides which allocation the caller releases.

The starter grows the array from three ints to six and saves the result in grown. On success, values takes the returned pointer and the existing three values are preserved. On failure, grown is NULL. The old allocation remains live through values, so the failure path frees values.

This model assumes a nonzero request. Check its byte count before calling realloc.

**Watch for:** Writing values = realloc(values, bytes) directly can lose the only pointer to the old allocation when realloc returns NULL.

**Check:** When a nonzero realloc request fails, who still owns the original allocation?

1. The caller
2. Nobody: it was automatically freed

<details><summary>Answer</summary>

The caller. Failure preserves the original allocation and its contents.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/allocation/2). In main.c, add values[0] = 12; after the first printf. After values = grown;, add printf("preserved_first=%d\n", values[0]);. Predict the three Console lines for successful growth. Run and identify the preserved value and the newly initialized value.

**Extend the example:** Keep values[0] = 12;. Replace the grown initializer with NULL to simulate failure without calling realloc. Replace the failure block with if (!grown) { printf("still_owned=%d\n", values[0]); free(values); return 0; }. Predict the output and run. The printed value shows why this branch still needs to release values.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read realloc(3)](../../manuals/realloc.3.txt) (included) — Check what happens to the original allocation on success and failure.

**Optional further reading (internet required):**

- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

**Use the documentation (optional):** If realloc fails for a nonzero requested size, what happens to the original allocation?

<details><summary>Compare your answer</summary>

It remains allocated and unchanged. Preserve the original pointer until success is known; assigning realloc directly to your only pointer can lose access to the old allocation.

</details>

Native source: `native/examples/allocation-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=allocation-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 7.3 Allocation failure and size calculations

Check that an array’s byte count fits in size_t before calling the allocator. A wrapped byte count can make the requested allocation smaller than the array. Check the C byte count before allocation; an OS page fault is a separate event from a failed allocation request.

`SIZE_MAX` is the largest value of size_t. Divide it by `sizeof(int)` to get the largest int count that fits the byte calculation. Reject larger counts before multiplying. Handle a zero count according to the function’s contract. The helper returns NULL immediately when fail is true, giving a repeatable failure path without exhausting memory. A size check prevents invalid arithmetic before a request. A successful allocation does not reveal physical page residency, and the simulated failure below does not measure memory pressure or trigger an actual OS fault.

### main.c

```c
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <stdbool.h>

void *allocate_for_demo(size_t bytes, bool fail) {
    if (fail) return NULL;
    return malloc(bytes);
}

int main(void) {
    size_t count = SIZE_MAX;
    if (count > SIZE_MAX / sizeof(int)) puts("overflow rejected");
    int *values = allocate_for_demo(4 * sizeof *values, true);
    if (!values) puts("simulated failure handled");
    free(values);
    return 0;
}
```

**Predict before running:** What two messages will the starter print, and which one comes from deliberately bypassing malloc?

Output:

```text
overflow rejected
simulated failure handled
```

On the course targets, sizeof(int) exceeds one, so the check rejects count = SIZE_MAX before a multiplication. The separate request for four ints passes true to the helper and gets NULL. free(NULL) is allowed and has no effect.

**An illustrative byte limit of 255 with four bytes per element**

| Element count | Bytes needed | Representable? |
| --- | --- | --- |
| 63 | 252 | Yes |
| 64 | 256 | No |

**Watch for:** Do not deliberately consume the machine’s memory to test failure handling. It is unreliable and can disrupt other work. Also distinguish arithmetic validation from the allocator’s own ability to satisfy a valid request.

**Check:** Should count * sizeof(int) be evaluated before checking for size overflow?

1. Yes
2. No

<details><summary>Answer</summary>

No. For this course target, an oversized size_t product can wrap. Comparing against the quotient before multiplying prevents an incorrect byte count.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/allocation/3). In main.c, change the last argument of allocate_for_demo to false. Replace the if line with if (!values) puts("allocation failed"); else { values[0] = 5; printf("allocated=%d\n", values[0]); }. Keep free(values); after both branches. Predict the output if the small request succeeds. Run and identify the bound check that still rejects SIZE_MAX.

**Extend the example:** Restore the starter. Change count to SIZE_MAX / sizeof(int); and predict whether overflow rejected appears. Then add + 1 to the initializer and run again. Both edits test the comparison without attempting a large allocation.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/allocation-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=allocation-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 7.4 Leaks, dangling pointers, and double frees

Ownership is a program convention explaining who releases an allocation. Copying a pointer does not copy the allocation or create another independent owner. A cached translation cannot make a dangling C pointer valid again.

A borrowed pointer lets a function access an object during a stated period. The caller keeps responsibility for that object. `copy_text` borrows source during the call. It returns a separate allocation on success and transfers responsibility for releasing the copy to the caller. Two pointer variables may name the same allocated object. Copying a pointer creates neither a second allocation nor a new page-table mapping.

### main.c

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

char *copy_text(const char *source) {
    size_t bytes = strlen(source) + 1;
    char *copy = malloc(bytes);
    if (copy) memcpy(copy, source, bytes);
    return copy;
}

int main(void) {
    char original[] = "Hi";
    char *copy = copy_text(original);
    if (!copy) return 1;
    copy[0] = 'B';
    printf("%s %s\n", original, copy);
    free(copy);
    copy = NULL;
    return 0;
}
```

**Predict before running:** When you change the first character through copy, what will each printed string contain?

Output:

```text
Hi Bi
```

original is a local array. copy_text allocates enough bytes for Hi and its terminator and copies all those bytes. Changing the copy to Bi leaves original as Hi. The caller releases copy after printing both strings and then assigns NULL to the pointer variable.

### The text copy has independent storage

Why does changing and freeing copy leave original unchanged?

Why does changing and freeing copy leave original unchanged? After copy[0] = B · before free(copy): Original character array contains Hi. original separate array Original character array; Allocated character array contains Bi. copy owns this allocation Allocated character array. After free(copy); copy = NULL: Original array remains alive contains Hi. original unchanged Original array remains alive; Pointer variable copy contains NULL · no target. ; Old allocation: lifetime ended contains released character storage; lifetime ended. . copy_text allocates strlen(source)+1 bytes, including the terminator. The program prints Hi Bi before freeing the copy. free does not itself set copy to NULL; the next assignment does. Any other aliases to that allocation would still be invalid.

copy_text allocates strlen(source)+1 bytes, including the terminator. The program prints Hi Bi before freeing the copy. free does not itself set copy to NULL; the next assignment does. Any other aliases to that allocation would still be invalid. Illustration of the supplied example; edits do not update this picture.

**Watch for:** A leak leaves an allocation unreachable without releasing it. A dangling pointer has lost its live target. A double free tries to release the same allocation a second time. Check that each return path transfers or releases every allocation it owns. Assigning NULL to one pointer leaves other aliases unchanged.

**Check:** If p and copy are char * variables, does p = copy allocate a second string?

1. Yes
2. No

<details><summary>Answer</summary>

No. It copies an address. Both pointers would reach the same allocation.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/allocation/4). In main.c, change copy[0] from B to P. Predict both strings, run and compare Console. Identify which code allocates the copy and which code must release it.

**Extend the example:** Before copy[0] = 'P'; add char *alias = copy;. Change the assignment to alias[0] = 'P';. Predict both strings and run. Both pointers refer to one allocated string. Keep its single free and use alias only before that call.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/allocation-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=allocation-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 7.5 A growing array and string builder

Length tells you how many elements are in use. Capacity tells you how many fit in the allocated buffer. A string also needs a byte for its zero terminator. Buffer capacity counts usable elements, not host pages or cache lines.

This starter is a builder for a zero-terminated string. It begins with a null pointer, length zero and capacity zero. After initialization, `length + 1` fits within capacity. append receives the addresses of the pointer, length and capacity so it can update them. It borrows a separate zero-terminated suffix. Keep the suffix outside the builder’s storage because growing can end that storage’s lifetime and memcpy requires disjoint areas. Capacity is an application measure in bytes. The allocator and OS may use other units internally, including virtual pages. A cache line and a database-format page are separate concepts; an allocation can span one or more virtual pages.

### main.c

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <stdbool.h>

bool append(char **text, size_t *length, size_t *capacity, const char *suffix) {
    size_t extra = strlen(suffix);
    if (*length == SIZE_MAX || extra > SIZE_MAX - *length - 1) return false;
    size_t needed = *length + extra + 1;
    if (needed > *capacity) {
        size_t next = *capacity ? *capacity : 8;
        while (next < needed) {
            if (next > SIZE_MAX / 2) { next = needed; break; }
            next *= 2;
        }
        char *grown = realloc(*text, next);
        if (!grown) return false;
        *text = grown;
        *capacity = next;
    }
    memcpy(*text + *length, suffix, extra + 1);
    *length += extra;
    return true;
}

int main(void) {
    char *text = NULL;
    size_t length = 0, capacity = 0;
    if (!append(&text, &length, &capacity, "hello") ||
        !append(&text, &length, &capacity, " C")) {
        free(text);
        return 1;
    }
    printf("%s\nlength=%zu fits=%d\n", text, length, capacity >= length + 1);
    free(text);
    return 0;
}
```

**Predict before running:** How many bytes are in use after each append, including the terminator? Does the second append require more capacity?

Output:

```text
hello C
length=7 fits=1
```

The helper checks the addition before computing needed. It grows through a temporary pointer when needed exceeds capacity. A failed request leaves the previous bytes, length and capacity intact. After securing room, memcpy copies the suffix and its terminating zero over the previous terminator, and the helper updates length. The original first append needs six bytes and chooses capacity 8. The second needs eight bytes total and fits without another allocation.

### A string builder reserves space for its terminator

After the first append, hello uses six of the eight reserved bytes.

Indexes 0 through 4 hold h, e, l, l and o. Index 5 holds the terminator. Indexes 6 and 7 are spare. Length is 5 and capacity is 8. The second append starts at index 5 and places its terminator at index 7, so the original allocation is large enough.

### Follow the original builder

- Line 29. Initialize an empty builder. The pointer is NULL, so the two sizes start at zero. (String bytes = —, Length = 0, Capacity = 0)
- Line 17. Request space for the first append. hello needs six bytes with the terminator. The initial capacity choice is eight. (String bytes = —, Length = 0, Capacity = 0)
- Line 20. Save capacity 8. The caller can now write within eight allocated bytes. (String bytes = —, Length = 0, Capacity = 8)
- Line 23. Record five bytes of content. The copied bytes include a zero terminator at index 5. (String bytes = hello\0, Length = 5, Capacity = 8)
- Line 10. Calculate the second append’s space requirement. Five current bytes, two suffix bytes and the terminator need eight bytes. The request fits. (String bytes = hello\0, Length = 5, Capacity = 8)
- Line 23. Record seven bytes of content. The suffix starts where the previous terminator was. Its own terminator lands at index 7. (String bytes = hello C\0, Length = 7, Capacity = 8)
- Line 35. Print the string, length and fit check. The allocated space includes the terminator. (String bytes = hello C\0, Length = 7, Capacity = 8)
- Line 36. Release the allocated storage. The program is finished with the builder’s contents. (String bytes = —, Length = 7, Capacity = 8)

**Watch for:** Capacity is not the number of initialized elements. Never traverse unused capacity as though it were meaningful content, and never discard the owner on a failed growth request.

**Check:** For a string of length 7, what minimum capacity is needed?

1. 7
2. 8

<details><summary>Answer</summary>

8. The terminator needs one additional char element.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/allocation/5). In main.c, replace the second append argument " C" with " C17". Replace the final printf with printf("%s\nlength=%zu capacity=%zu\n", text, length, capacity);. Predict the string, length and capacity. Run, then restore only the suffix to " C" and compare the two runs.

**Extend the example:** Keep the printf that displays capacity. Compare second suffixes "", " C" and " C!". Predict which one first grows the capacity and use Console to check. The growable integer array in chapter practice tracks its length and capacity in elements and has no string terminator.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory
- [Read memcpy(3)](../../manuals/memcpy.3.txt) (included) — Check byte counts, valid object ranges, and the non-overlap requirement.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/allocation-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=allocation-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

Allocate and release an array in the square-number exercise. Then practise growing an integer buffer while keeping length and capacity separate. Keep length, capacity and lifetime separate from the OS mapping granularity.

### Allocate & release

Edit `native/exercises/heap.c`, then run:

```sh
make exercise EXERCISE=heap
```

### Build a growable int array

Edit `native/exercises/grow.c`, then run:

```sh
make exercise EXERCISE=grow
```

Chapter workspace command: `make chapter CHAPTER=allocation`.

Generated from dist/part2.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/allocation
