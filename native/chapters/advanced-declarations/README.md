# Chapter 35: Advanced declarations and qualifiers

Part 7: Writing portable C. Teaching baseline: C17.

Read complex declarators, actual row types and qualifier contracts before composing interfaces.

## Outcomes

- Distinguish an array of pointers from a pointer to a row.
- Supply truthful extents and separate pointer const from pointee const.
- Reject incompatible declarations before running.

## 35.1 Pointers to rows and arrays of pointers

Read a C declarator from its identifier outward. Parentheses change what a pointer points to.

An array of three int values is a row type. int (*row)[3] is a pointer to a row; int *items[3] is an array of three pointers to int. In a function parameter, int a[][3] adjusts to int (*a)[3]; the first extent is not carried by the pointer. Supply the actual row count separately. Each row in a real multidimensional array is contiguous; moving one row advances sizeof a[0], not a fixed number of host bytes. Compare the [pointer prerequisite](https://snowch.github.io/c-foundry/#/chapter/pointers/3).

### main.c

```c
#include <stdio.h>
#include <stddef.h>
static int last(size_t rows,int a[][3],int *out){
    if(!rows)return 0;
    *out=a[rows-1][2];
    return 1;
}
int main(void){
    int a[2][3]={{1,2,3},{4,5,6}};
    int (*row)[3]=a;
    int *items[3]={&a[0][0],&a[1][0],&a[1][2]};
    int result=-1;
    int ok=last(2,row,&result);
    printf("row=%d indirect=%d result=%d ok=%d\n",row[1][2],*items[1],result,ok);
    printf("row stride equals row size=%d\n",
           sizeof *row==sizeof a[0] && (row+1)==&a[1]);
    ok=last(0,row,&result);
    printf("empty=%d retained=%d\n",ok,result);
    return 0;
}
```

**Predict before running:** Which value comes from the pointer array and which from the contiguous row?

Output:

```text
row=6 indirect=4 result=6 ok=1
row stride equals row size=1
empty=0 retained=6
```

The pointer-to-row selects the second row then the third element, 6. The pointer array selects its second stored pointer, whose target is the first element of the second row, 4. An empty count returns without reading or changing result.

**Declarator and target shapes**

| Declaration | Meaning | Element selected |
| --- | --- | --- |
| int (*row)[3] | Pointer to whole row | row[1][2] → 6 |
| int *items[3] | Array of three pointers | *items[1] → 4 |

**Watch for:** Do not flatten a multidimensional object by indexing past an inner row; do not pass an array of pointers as if it were a pointer to a contiguous row. The caller must supply a truthful extent. No specific int or pointer size is assumed.

**Check:** Which type can receive a in this example without a cast?

1. int **
2. int (*)[3]
3. int *[3]

<details><summary>Answer</summary>

int (*)[3]. The outer array converts to a pointer to its first element, a three-int row.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/advanced-declarations/1). Change the second row to {8,9,10}. Predict row=10, indirect=8 and result=10; empty retains 10. Run both versions.

**Extend the example:** Compile the separate invalid-type diagnostic probe with python3 tools/check_advanced_c.py --compiler gcc. It is rejected at compile time; do not cast to suppress the diagnostic or execute the invalid access.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

**Use the documentation (optional):** What type does the outer array parameter adjust to?

<details><summary>Compare your answer</summary>

A pointer to its first row, not a pointer to a pointer.

</details>

Native source: `native/examples/advanced-declarations-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=advanced-declarations-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 35.2 Read-only access and pointer qualifiers

Const on a pointed-to type and const on a pointer protect different things.

const int *p permits p to change but disallows writing to *p through that access path. int *const q keeps q bound to the same target but permits changing that int. Neither creates ownership; a const-qualified access does not make an originally mutable object immutable through all aliases. The read-only function receives an explicit length. The non-overlapping output contract matters for restrict: compare the [verified restrict example](https://snowch.github.io/c-foundry/#/chapter/simd-compiler/2) and never call it with conflicting accesses.

### main.c

```c
#include <stdio.h>
#include <stddef.h>
static int sum(const int *p,size_t n){
    int total=0;
    for(size_t i=0;i<n;++i)total+=p[i];
    return total;
}
int main(void){
    int a[]={2,4,6};
    const int *p=a;
    int *const q=&a[1];
    printf("before=%d first=%d\n",sum(p,3),*p);
    *q=8;
    ++p;
    printf("after=%d suffix=%d q=%d\n",sum(a,3),sum(p,2),*q);
    return 0;
}
```

**Predict before running:** Predict the suffix sum after q changes its target value.

Output:

```text
before=12 first=2
after=16 suffix=14 q=8
```

Initially 2+4+6=12. Mutating the second element through q changes the original object. After advancing p, its two-element suffix is 8+6=14; the full sum is 16.

**Qualifiers on different parts of a declaration**

| Type | May change pointer? | May write through pointer? |
| --- | --- | --- |
| const int * | Yes | No |
| int *const | No | Yes |
| const int *const | No | No |

**Watch for:** Do not cast away const to write into a genuinely const object. A pointer does not prove an object's lifetime or length; const is not a thread synchronization mechanism. The small fixture keeps all sums representable.

**Check:** Which action is permitted through q?

1. Reassign q to another element
2. Write to the int q points to
3. Write through p

<details><summary>Answer</summary>

Write to the int q points to. q is a const pointer to mutable int, whereas p points to const int.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/advanced-declarations/2). Change *q=8 to *q=10. Predict after=18 suffix=16 q=10; the initial result is unchanged.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

Native source: `native/examples/advanced-declarations-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=advanced-declarations-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Explain the type and bounds of a caller's data without casting away a mismatch.

1. Run both original and edited examples.
2. Explain where the second row begins and trace the qualifier changes.
3. Run the independent invalid-declaration diagnostic checker.

### Check your work

- Exact changed row values, unchanged empty result and explicit ownership contract.
- No out-of-bounds or invalid restrict access.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=advanced-declarations-1
```

Chapter workspace command: `make chapter CHAPTER=advanced-declarations`.

Generated from dist/part7.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/advanced-declarations
