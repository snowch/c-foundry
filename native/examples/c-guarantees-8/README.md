# Floating-point rounding, cancellation, and tolerances

Complete Linux example, ready to edit and run in the browser terminal.

## 32.8 Floating-point rounding, cancellation, and tolerances

Floating-point arithmetic approximates many real-number operations. A type with more precision still cannot represent every decimal fraction exactly.

Finite binary64 double represents only some real numbers. This fixture checks the format characteristics, sets nearest rounding and verifies at runtime that the midpoint 2^53+1 rounds to 2^53 and 2^53+2 is the next increment. Relevant additions are stored through volatile double objects before comparison/subtraction, even on targets with excess expression precision; no fast-math. It restores the previous rounding mode. nearly_equal uses max(absolute tolerance, relative tolerance×max(|a|,|b|)); finite input, nonnegative tolerance and deliberately bounded |a|, |b| and relative domain keep arithmetic in range. Choose tolerances by application error budget; near equality is not a consistent ordering.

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

bool nearly_equal(double a,double b,double absolute,double relative){
    if(!isfinite(a)||!isfinite(b)||!isfinite(absolute)||!isfinite(relative)||
       absolute<0.0||relative<0.0)return false;
    /* Domain for this teaching helper: finite |a|,|b|,relative <= 1. */
    if(fabs(a)>1.0||fabs(b)>1.0||relative>1.0)return false;
    double scale=fmax(fabs(a),fabs(b));
    return fabs(a-b)<=fmax(absolute,relative*scale);
}

int main(void) {
    int previous=fegetround();if(previous<0||fesetround(FE_TONEAREST)!=0)return 1;
    volatile double a=0.1,b=0.2,big=0x1p53,one=1.0;
    volatile double midpoint=big+1.0, next=big+2.0;
    if(fegetround()!=FE_TONEAREST||midpoint!=big||next-big!=2.0){fesetround(previous);return 1;}
    volatile double sum=a+b;
    volatile double rounded_big=big+one;
    volatile double lost=rounded_big-big;
    double spacing=nextafter(big,INFINITY)-big;
    printf("sum=%.17g exact=%d close=%d\n",sum,sum==0.3,nearly_equal(sum,0.3,1e-15,1e-12));
    printf("rounded_big=%.0f small_increment_lost=%d lost=%.0f spacing=%.0f\n",rounded_big,lost==0.0,lost,spacing);
    if(fesetround(previous)!=0)return 1;
    return 0;
}
```

**Predict before running:** Why can adding one near 2^53 be lost before the subtraction?

Output:

```text
sum=0.30000000000000004 exact=0 close=1
rounded_big=9007199254740992 small_increment_lost=1 lost=0 spacing=2
```

Stored 0.1+0.2 differs exactly from 0.3 but falls within tolerance. Near 2^53, nextafter spacing is two. A stored nearest-even midpoint addition of one returns the original value, so subtracting it gives zero; adding two reaches the next representable value. Printing more digits reveals stored approximations, not recovered lost information.

**Actual representable points near 2^53**

| Exact mathematical point | Stored under nearest-even |
| --- | --- |
| 2^53 | 9007199254740992 |
| 2^53+1 (midpoint) | 9007199254740992 |
| 2^53+2 | 9007199254740994 |

**Watch for:** Near-equality is generally not transitive and must not define qsort ordering. The safe domain of this helper is deliberately narrower than all finite doubles; a general-purpose comparison must handle overflow in its own calculations.

**Check:** Should one fixed epsilon be used for every magnitude and application?

1. Yes, DBL_EPSILON is a universal error allowance
2. No, choose absolute/relative tolerances from the problem’s error budget

<details><summary>Answer</summary>

No, choose absolute/relative tolerances from the problem’s error budget. DBL_EPSILON describes spacing near one, not every accumulated error or acceptable application difference.

</details>

**Try:** Edit the example in Browser Linux.  In native/examples/c-guarantees-8/main.c change one=1.0 to one=2.0 and choose Run edited source in Linux. Predict rounded_big=9007199254740994 small_increment_lost=0 lost=2 spacing=2 under the verified contract; compare the actual output.

**Extend the example:** Use make check-numeric for independent near-zero and relative tolerance cases, nontransitivity and invalid finite-domain inputs. The native example links -lm; neither format checks nor setting nearest alone prove every IEEE behavior.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: floating-point limits (included in the explanation above) — Find precision, exponent-range, and subnormal-support macros.
- [Read fenv(3)](../../manuals/fenv.3.txt) (included) — Check rounding modes and implementation support before relying on them.

**Optional further reading (internet required):**

- [C reference: floating-point limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/c-guarantees-8/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-8 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

