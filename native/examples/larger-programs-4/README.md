# Function pointers and callbacks

Complete Linux example, ready to edit and run in the browser terminal.

## 9.4 Function pointers and callbacks

A function pointer identifies a function of a compatible type. A callback is a function you supply for another component to call through that pointer.

Also editable and runnable inline in the browser course. Run here, or use Browser Linux for a full GCC build.

`qsort` calls the comparison function you supply. It passes each element’s address as a const void pointer. compare_ints converts each address to const int * because the elements are ints. A negative result places a before b, zero makes them compare equal, and a positive result places a after b. Pass the array’s element count and size to qsort, and use the required callback type. Open [qsort(3), SYNOPSIS](https://snowch.github.io/c-foundry/#/manual/qsort.3/SYNOPSIS). The standard-library header is stdlib.h, and the comparison callback receives two const void pointers and returns int. Match the documented function-pointer type rather than casting an incompatible function. The [DESCRIPTION](https://snowch.github.io/c-foundry/#/manual/qsort.3/DESCRIPTION) section explains the negative, zero and positive contract.

### main.c

```c
#include <stdio.h>
#include <stdlib.h>

int compare_ints(const void *left, const void *right) {
    int a = *(const int *)left;
    int b = *(const int *)right;
    return (a > b) - (a < b);
}

int main(void) {
    int values[] = {7, -3, 0, 7};
    qsort(values, 4, sizeof values[0], compare_ints);
    for (size_t i = 0; i < 4; i++) printf("%s%d", i ? " " : "", values[i]);
    puts("");
    return 0;
}
```

**Predict before running:** How will reversing the comparison order move the four values, including both copies of 7?

Output:

```text
-3 0 7 7
```

The expressions a > b and a < b each yield 0 or 1. Their difference gives the comparison sign using only those small values. qsort uses a consistent order to place the integers. The C interface leaves the sorting algorithm and the relative order of equal elements to the implementation.

**Comparison signs in the original comparator**

| Relationship | a > b | a < b | Result |
| --- | --- | --- | --- |
| a < b | 0 | 1 | -1 |
| a == b | 0 | 0 | 0 |
| a > b | 1 | 0 | 1 |

**Watch for:** Subtracting a and b can overflow for extreme ints. Subtract their comparison results instead. Supply a compatible callback type so the library calls it with the correct arguments.

**Check:** Why would return a - b be unsafe for a comparator that must support every int pair?

1. It can overflow
2. qsort only accepts positive results

<details><summary>Answer</summary>

It can overflow. A comparator should handle every supported int pair without undefined signed overflow.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/larger-programs/4). In compare_ints, replace return (a > b) - (a < b); with return (a < b) - (a > b);. Predict the four values and choose Run code. Check where both copies of 7 appear.

**Extend the example:** Restore the starter. Add #include <limits.h> and use {INT_MAX, INT_MIN, 0, INT_MAX} for values. Predict the order and run. Reverse the comparator again and run. The printed integer bounds depend on the target.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: functions (included in the explanation above) — Read declarations, parameter types, and the rules for calling functions.
- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.

**Optional further reading (internet required):**

- [C reference: functions](https://en.cppreference.com/w/c/language/functions.html)
- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)

Native source: `native/examples/larger-programs-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=larger-programs-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

