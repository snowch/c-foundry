# Interfaces, ownership contracts, and error reporting

Complete Linux example, ready to edit and run in the browser terminal.

## 9.5 Interfaces, ownership contracts, and error reporting

A usable interface explains more than parameter types. State what it borrows, what it owns, how it reports failure, and what its outputs mean after failure.

Also editable and runnable inline in the browser course. Run here, or use the native command below with your own C toolchain.

A contract states the inputs a caller provides and the results the function promises. copy_name borrows a valid terminated source and writes through the caller’s pointer slot. If out is NULL, it returns BAD_INPUT. For a valid output slot, it first stores NULL. A null source gives BAD_INPUT and a failed allocation gives NO_MEMORY. On OK, the slot points to a new allocation whose owner must free it. This interface uses its own Status values, not errno. Check the returned status first; a nonzero errno left by an unrelated call would tell you nothing about copy_name. BAD_INPUT needs a corrected argument; NO_MEMORY can be propagated to a caller that owns the recovery decision. Do not retry either unconditionally. For a documented POSIX stream failure, save the actual error before cleanup as shown in [Text and binary file I/O](https://snowch.github.io/c-foundry/#/chapter/files-bytes/1). A successful compile and link do not establish a function’s runtime contract. Use the manual’s DESCRIPTION and RETURN VALUE for a library function, and its documented failure conditions for the actual interface. The project below has an application contract written in its header; a caller uses its own Status values rather than importing a different API’s error rule.

### main.c

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef enum { OK, BAD_INPUT, NO_MEMORY } Status;

Status copy_name(const char *source, char **out) {
    if (!out) return BAD_INPUT;
    *out = NULL;
    if (!source) return BAD_INPUT;
    size_t bytes = strlen(source) + 1;
    char *copy = malloc(bytes);
    if (!copy) return NO_MEMORY;
    memcpy(copy, source, bytes);
    *out = copy;
    return OK;
}

int main(void) {
    char *name = NULL;
    Status result = copy_name("Ada", &name);
    if (result != OK) return 1;
    printf("%s\n", name);
    free(name);
    name = NULL;
    printf("bad input=%d\n", copy_name(NULL, &name) == BAD_INPUT);
    return 0;
}
```

**Predict before running:** What will the two calls report after changing the first source to Grace?

Output:

```text
Ada
bad input=1
```

name begins as NULL. The first call returns OK and writes the address of its own copy of Ada into name. main prints that string and releases it, then resets name to NULL. The next call uses a null source and returns BAD_INPUT. The status line reports that result. An additional check can confirm that the output slot holds NULL.

**Results when the caller provides an output slot**

| Result | Value stored through out | Release responsibility |
| --- | --- | --- |
| OK | Pointer to the new copy | Caller releases the new copy |
| BAD_INPUT | NULL for a null source | No new allocation |
| NO_MEMORY | NULL | No new allocation |

**Watch for:** Use an output slot that can safely be overwritten. Release any allocation it already owns first, or use a separate slot. A present source must point to a valid terminated string. Do not replace an explicit application status with errno or report success after a failed operation.

**Check:** Which returned status transfers ownership of a newly allocated string through the output slot?

1. OK
2. BAD_INPUT
3. NO_MEMORY

<details><summary>Answer</summary>

OK. OK means the output slot points to the allocated copy. The caller takes responsibility for freeing it.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/larger-programs/5). Change copy_name("Ada", &name) to copy_name("Grace", &name). Predict and run. After the bad input printf, add printf("output_null=%d\n", name == NULL);. Run again and identify which result transferred a copy that needed free.

**Extend the example:** After the output_null check, add printf("slot_missing=%d\n", copy_name("Ada", NULL) == BAD_INPUT);. Run and identify which argument prevents this call from writing an output. The chapter’s Browser Linux project uses a separately compiled caller to check its record-store contract.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: functions (included in the explanation above) — Read declarations, parameter types, and the rules for calling functions.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: functions](https://en.cppreference.com/w/c/language/functions.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/larger-programs-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=larger-programs-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

