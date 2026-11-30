# Paths, filenames, case, and bounded construction

Complete Linux example, ready to edit and run in the browser terminal.

## 33.6 Paths, filenames, case, and bounded construction

A path is interpreted by a host, not by the C language alone. Define filename policy and let callers supply locations instead of baking in Linux conventions.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

Absolute path syntax, separators, case sensitivity, Unicode path APIs, reserved names, symlinks, and path length limits vary by filesystem and host configuration. Even Windows and macOS have configurable case behavior. strcmp comparing two names does not establish that the filesystem treats them as different files. The example constructs a bounded relative path for a documented Unix-like adapter and checks snprintf truncation; another adapter can use its host rules. The audit project uses an even narrower common ASCII basename policy, including Windows device-name exclusions, to make its supported set testable. The bounded snprintf result is a would-have-written count. The path policy does not depend on locale-specific formatting or case folding; keep that policy explicit even if a host accepts other names.

### main.c

```c
#include <stdio.h>
#include <string.h>

static int format_path(char *out, size_t capacity, const char *directory, const char *name) {
    int required = snprintf(NULL, 0, "%s/%s", directory, name);
    if (required < 0 || (size_t)required >= capacity) return 0;
    int n = snprintf(out, capacity, "%s/%s", directory, name);
    return n == required;
}
int main(void) {
    char path[32];
    if (!format_path(path, sizeof path, "data", "people.tdb")) return 1;
    char short_path[4];
    int rejected = !format_path(short_path, sizeof short_path, "data", "people.tdb");
    printf("path=%s truncated_rejected=%d names_differ=%d\n", path, rejected, strcmp("Data.tdb", "data.tdb") != 0);
    return 0;
}
```

Output:

```text
path=data/people.tdb truncated_rejected=1 names_differ=1
```

format_path first calls snprintf with size zero to measure the required character count without writing; the count excludes the terminator. Reject if it is negative or at least the capacity. Only the fitting destination is formatted; check the second return against the first. The four-byte destination remains untouched. Comparing two names tests C strings only.

**Watch for:** FILENAME_MAX is not a universal promise that every possible path fits. Never treat a lexical basename whitelist as a sandbox against a hostile directory, symlinks, or concurrent filesystem changes.

**Check:** Does strcmp("Data.tdb", "data.tdb") != 0 prove two distinct files exist?

1. Yes, C string comparison defines filesystem identity
2. No, filesystem case and identity rules are a separate contract

<details><summary>Answer</summary>

No, filesystem case and identity rules are a separate contract. Names can compare differently while referring to the same object on a case-insensitive filesystem.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/portable-c/6). Save your current draft before restoring or editing, and paste it back when finished. Change people.tdb to people-2.tdb in the first format_path call. Run code: path=data/people-2.tdb, truncated_rejected=1. The second call still preflights the original name against four bytes. Does this guarantee the host will accept the longer path? Explain.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- [Read strcmp(3)](../../manuals/strcmp.3.txt) (included) — Check the meaning of negative, zero, and positive results.
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/portable-c-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

