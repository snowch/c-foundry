# NaN, infinity, and finite numeric input

Complete Linux example, ready to edit and run in the browser terminal.

## 32.9 NaN, infinity, and finite numeric input

A floating-point result can be finite, infinite, or NaN on the supported IEEE-style targets. Test the category you require rather than relying on ordinary comparisons.

On the stated targets NAN and INFINITY supply special values without invalid arithmetic. Quiet NaN is unordered; equality with itself and ordered comparisons are false. Use isnan, isinf, isfinite. strtod can accept NaN/infinity spellings, optional signs, leading whitespace and hexadecimal floating literals under the current locale (C locale at startup unless changed). parse_finite rejects no conversion, any remaining suffix including trailing whitespace, ERANGE (overflow or range/underflow errors), and nonfinite value before writing. This is a finite-only conversion policy, not strict decimal protocol grammar. Classification requires appropriate compiler options, not fast-math assumptions.

### main.c

```c
#include <stdio.h>
#include <stdbool.h>
#include <limits.h>
#include <stdint.h>
#include <stddef.h>
#include <math.h>
#include <float.h>
#include <fenv.h>
_Static_assert(FLT_RADIX==2&&DBL_MANT_DIG==53&&DBL_MAX_EXP==1024,
               "This native demonstration requires binary64 double");
#include <stdlib.h>
#include <errno.h>
#if !defined(NAN)||!defined(INFINITY)
#error "This example requires NaN and infinity support"
#endif

bool parse_finite(const char *text,double *out){
    char *end;errno=0;double value=strtod(text,&end);
    if(end==text||*end!='\0'||errno==ERANGE||!isfinite(value))return false;
    *out=value;return true;
}

int main(void) {
    double quiet=NAN,infinite=INFINITY,value=7.0;
    printf("nan_self_equal=%d nan_classified=%d infinity_classified=%d\n",quiet==quiet,isnan(quiet)!=0,isinf(infinite)!=0);
    bool bad=parse_finite("nan",&value);printf("nan_rejected=%d preserved=%d\n",!bad,value==7.0);
    bool good=parse_finite("-1.25",&value);printf("finite_accepted=%d value=%.2f\n",good,value);
    return 0;
}
```

**Predict before running:** Does strtod accepting a spelling require the finite-only helper to accept it?

Output:

```text
nan_self_equal=0 nan_classified=1 infinity_classified=1
nan_rejected=1 preserved=1
finite_accepted=1 value=-1.25
```

NaN fails self equality and is classified; infinity is classified. The text nan is rejected, preserving 7.0. The finite -1.25 conversion succeeds. Successful parsing alone does not imply a finite-only contract or later integer range.

### A numeric spelling can still violate the field policy

Why must the parser test isfinite after strtod succeeds?

Why must the parser test isfinite after strtod succeeds? strtod result, complete field and no range error?. Finite result: -1.25. Accept; assign output. finite_accepted=1 value=-1.25; Nonfinite result: nan. Reject; preserve output 7.0. nan_rejected=1 preserved=1. The parser also rejects empty conversion and trailing input. Quiet NaN is unordered: nan==nan is false. Use isnan/isinf/isfinite rather than equality with NAN.

The parser also rejects empty conversion and trailing input. Quiet NaN is unordered: nan==nan is false. Use isnan/isinf/isfinite rather than equality with NAN. Illustration of the supplied example; edits do not update this picture.

**Watch for:** A check such as value < minimum || value > maximum can miss NaN because both ordered comparisons are false. Do not compile these classification examples with -ffast-math, whose assumptions can invalidate NaN/infinity reasoning.

**Check:** Which check establishes a finite value for a finite-only field?

1. isfinite(value)
2. value == value, which also accepts infinity

<details><summary>Answer</summary>

isfinite(value). Self-equality excludes quiet NaN but still permits infinities; isfinite excludes both categories.

</details>

**Try:** Edit the example in Browser Linux.  In native/examples/c-guarantees-9/main.c change only parse_finite("nan",&value) to parse_finite("inf",&value), rename nan_rejected= to inf_rejected= and run. Predict rejection and preserved=1. Restore between runs; test empty text, suffix, large exponent, leading/trailing whitespace and a hexadecimal finite value with a fresh sentinel.

**Extend the example:** make check-numeric checks the actual helper’s classification, range, whitespace and hexadecimal policy independently. A decimal-only protocol needs additional grammar validation before strtod.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read sqrt(3)](../../manuals/sqrt.3.txt) (included) — sqrt, sqrtf, sqrtl - square root function
- [Read strtod(3)](../../manuals/strtod.3.txt) (included) — Check endptr, range errors, and acceptance of infinity/NaN before enforcing a finite-input policy.

**Optional further reading (internet required):**

- [C reference: mathematical functions](https://en.cppreference.com/w/c/numeric/math.html)

Native source: `native/examples/c-guarantees-9/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-9 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

