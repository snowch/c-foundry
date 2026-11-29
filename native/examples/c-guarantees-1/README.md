# Defined, implementation-defined, unspecified, and undefined behavior

Complete Linux example, ready to edit and run in the browser terminal.

## 32.1 Defined, implementation-defined, unspecified, and undefined behavior

Some C rules specify results, some permit implementation or evaluation choices, and undefined behavior imposes no requirements.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

Unsigned arithmetic is modulo one more than its maximum. Implementation-defined behavior is a documented implementation choice, such as plain char signedness. Unspecified behavior permits alternatives without requiring a single documented or consistent choice, such as evaluation order of independent arguments. Ordinary signed overflow has undefined behavior; do not execute it to compare results. The runnable code demonstrates only a language minimum and specified unsigned behavior, not all valid programs’ determinism.

### Unsigned wrap and signed overflow are different

Only the unsigned result is defined to wrap modulo its type’s range.

Adding unsigned 1 to UINT_MAX yields unsigned zero by modular arithmetic. Evaluating signed INT_MAX plus signed 1 exceeds the signed int range and has undefined behavior. Do not evaluate that signed expression to test whether it overflowed; check beforehand.

No particular int width is assumed.

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
  unsigned wrapped = UINT_MAX;
  wrapped += 1;
  printf("char_bits_at_least8=%d unsigned_wrap=%u\n", CHAR_BIT >= 8, wrapped);
  return 0;
}
```

**Predict before running:** Why does UINT_MAX followed by one unsigned increment produce zero?

Output:

```text
char_bits_at_least8=1 unsigned_wrap=0
```

wrapped starts at UINT_MAX. Adding one produces zero by unsigned modulo arithmetic, regardless of width. CHAR_BIT>=8 is a C17 minimum. UINT_MAX+1 here names the mathematical modulus, not a C unsigned computation. Signed overflow has no corresponding wrap guarantee.

**Rule, choice and required evidence**

| Category | Example | Evidence |
| --- | --- | --- |
| Specified rule | unsigned wrap | C language rule |
| Implementation-defined | plain char signedness | implementation documentation |
| Unspecified | independent argument evaluation order | reason about allowed alternatives |
| Undefined | ordinary signed overflow | avoid; no guaranteed result |

**Watch for:** An observed compiler result cannot turn undefined behavior into a portable rule.

**Check:** Is signed overflow merely an implementation-defined wrap choice?

1. No, it is undefined behavior in standard C
2. Yes

<details><summary>Answer</summary>

No, it is undefined behavior in standard C. Standard unsigned and signed arithmetic have different overflow contracts.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/1). Change wrapped += 1 to wrapped += 2. Predict unsigned_wrap=1 and run. Then add printf("char_min=%d char_max=%d\n", CHAR_MIN, CHAR_MAX); before return to inspect the target’s plain char range. Identify which choice is documented and which evaluation-order choice is unspecified.

**Extend the example:** Compare actual plain char range across supported targets and their documentation. Do not run signed overflow or rely on a past observed undefined result.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/c-guarantees-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

