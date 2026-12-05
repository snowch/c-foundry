# Bounded records and reliable numeric parsing

Complete Linux example, ready to edit and run in the browser terminal.

## 33.8 Bounded records and reliable numeric parsing

Parse a bounded decimal field with a stated grammar, range checks, and full consumption. Do not use a conversion’s numeric result as its success indicator.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

This parser accepts a span of 1 to 32 decimal digit bytes (leading zeros allowed), not a NUL-terminated input contract. The caller supplies n readable bytes. It checks every digit, copies to a local 33-byte buffer, terminates it, clears errno, converts with strtoumax in base 10, checks range and exact end pointer, then assigns the uint32_t output. A failed check leaves the previous output unchanged. This decimal field accepts only ASCII digits and checks full consumption; it does not accept a locale-specific decimal separator. Keep this storage grammar distinct from a display format chosen in lesson 7. A rejected field keeps the last accepted value; report the invalid record and obtain corrected input before attempting the conversion again. A retry with unchanged bytes has no reason to produce a different grammatical or range result.

### main.c

```c
#include <errno.h>
#include <inttypes.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

bool parse_id(const char *text, size_t n, uint32_t *out) {
    if (!n || n > 32) return false;
    for (size_t i = 0; i < n; ++i) if (text[i] < '0' || text[i] > '9') return false;
    char buffer[33]; memcpy(buffer, text, n); buffer[n] = 0;
    errno = 0; char *end;
    uintmax_t value = strtoumax(buffer, &end, 10);
    if (errno == ERANGE || end != buffer + n || value > UINT32_MAX) return false;
    *out = (uint32_t)value; return true;
}
int main(void) {
    uint32_t value = 7;
    int maximum = parse_id("4294967295", 10, &value);
    printf("maximum=%d value=%" PRIu32 "\n", maximum, value);
    value = 7;
    int rejected = !parse_id("4294967296", 10, &value);
    printf("overflow_rejected=%d retained=%" PRIu32 "\n", rejected, value);
    value = 7;
    bool sign_ok = parse_id("-1", 2, &value);
    printf("sign_rejected=%d sign_retained=%" PRIu32 "\n", !sign_ok, value);
    return 0;
}
```

**Predict before running:** Before checking, start with output 7. Predict the accepted value for the digit span 0000000012, then whether 4294967296 and an empty span replace it. Which check matters after conversion?

Output:

```text
maximum=1 value=4294967295
overflow_rejected=1 retained=7
sign_rejected=1 sign_retained=7
```

The maximum accepted value is 4294967295. Reset the sentinel before testing 4294967296 and again before testing -1. The second and third calls reject for different reasons while preserving their own sentinel. Conversion and printf are separate statements.

**Watch for:** Atoi cannot distinguish a valid zero from a conversion failure and does not provide a safe overflow policy. Checking errno without checking consumption and the destination range is also incomplete.

**Check:** Starting with output 12, the parser receives 4294967296 as ten digits. What is the result?

1. Accept and wrap to zero
2. Reject and retain 12
3. Accept because every digit is decimal

<details><summary>Answer</summary>

Reject and retain 12. A successful wide conversion can still exceed UINT32_MAX. The output is assigned only after every check succeeds, so it stays 12. Leading zeros alone are accepted; an empty span is not.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/portable-c/8). Save your current draft before restoring or editing, and paste it back when finished. Replace 4294967296 with 0000000001 in the second call; leave the length 10. Run code: overflow_rejected=0 retained=1; sign_rejected=1 sign_retained=7. For an empty span use length 0. Explain the difference between accepted leading zeros and rejected non-digits.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read strtol(3)](../../manuals/strtol.3.txt) (included) — Check endptr, accepted syntax, range errors, and full-input validation.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

Native source: `native/examples/portable-c-8/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-8 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

