# Floating-point underflow, subnormals, and range errors

Complete Linux example, ready to edit and run in the browser terminal.

## 32.10 Floating-point underflow, subnormals, and range errors

Subnormals extend the positive representable range below the smallest normal; very small results may round with reduced precision or to zero.

DBL_MIN is the smallest positive normal double, not the most negative finite value. This target needs binary64 format, gradual subnormals in actual execution and nearest-even rounding. Static format support alone does not prove runtime mode: the fixture stores and classifies below-normal and smallest positive values and verifies the half-smallest midpoint rounds to zero. It restores the previous rounding mode. A finite subnormal can be exact; formal underflow/error reporting depends on operation, inexactness and math-library policy. This example checks categories, not universal errno or exception flags.

### Tiny positive results can become subnormal or zero

Binary64 gradual underflow extends below DBL_MIN without unsigned-style wraparound.

Read the boxes in increasing value, starting at zero. Zero is followed by the smallest positive subnormal, two to the power minus one thousand seventy-four. Half of DBL_MIN is two to the power minus one thousand twenty-three and remains subnormal. DBL_MIN is two to the power minus one thousand twenty-two and is the smallest positive normal binary64 double. Halving the smallest positive subnormal rounds to zero under round-to-nearest. The picture shows value categories, not proportional distances.

The experiment requires binary64, gradual subnormals, and round-to-nearest. Boxes are not to scale; the C classification functions determine the printed results.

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



int main(void) {
    _Static_assert(DBL_HAS_SUBNORM==1,"This fixture requires gradual subnormals");
    int previous=fegetround();if(previous<0||fesetround(FE_TONEAREST)!=0)return 1;
    volatile double below_normal=scalbn(DBL_MIN,-1);
    volatile double smallest=nextafter(0.0,1.0);
    volatile double source=smallest;
    volatile double half=scalbn(source,-1);
    if(fegetround()!=FE_TONEAREST||fpclassify(below_normal)!=FP_SUBNORMAL||
       fpclassify(smallest)!=FP_SUBNORMAL||half!=0.0){fesetround(previous);return 1;}
    volatile double lost=scalbn(source,-1);
    printf("below_min_is_subnormal=%d smallest_positive=%d\n",fpclassify(below_normal)==FP_SUBNORMAL,smallest>0.0);
    printf("scaled_to_zero=%d finite_subnormal=%d lost_is_subnormal=%d\n",lost==0.0,isfinite(below_normal)!=0,fpclassify(lost)==FP_SUBNORMAL);
    if(fesetround(previous)!=0)return 1;
    return 0;
}
```

**Predict before running:** Which runtime category does scaling the smallest subnormal by 2^0 preserve?

Output:

```text
below_min_is_subnormal=1 smallest_positive=1
scaled_to_zero=1 finite_subnormal=1 lost_is_subnormal=0
```

scalbn(DBL_MIN,-1) is positive subnormal; nextafter(0,1) supplies the smallest positive value. Halving it under the checked contract produces zero, not a subnormal. Classification fields are actual runtime evidence on this target.

**Watch for:** A finite check alone does not detect every underflow because a tiny result may be a finite subnormal or zero. Decide whether tiny values are acceptable; rejecting every ERANGE in a parser is one strict policy, not the only valid numerical policy.

**Check:** What does DBL_MIN describe?

1. The most negative finite double
2. The smallest positive normal double

<details><summary>Answer</summary>

The smallest positive normal double. Use -DBL_MAX for the negative finite endpoint; subnormal values may exist between zero and DBL_MIN.

</details>

**Try:** Edit the example in Browser Linux.  In native/examples/c-guarantees-10/main.c change only lost=scalbn(source,-1) to lost=scalbn(source,0) and Run edited source in Linux. Predict scaled_to_zero=0 finite_subnormal=1 lost_is_subnormal=1. The separate midpoint check remains unchanged.

**Extend the example:** Restore. Print DBL_MIN and smallest with %a to inspect actual binary scaling representation; formatting may differ across libraries. A zero is not automatically evidence of underflow. Record the host/guest rounding and classification assumptions.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: floating-point limits (included in the explanation above) — Find precision, exponent-range, and subnormal-support macros.
- [Read sqrt(3)](../../manuals/sqrt.3.txt) (included) — sqrt, sqrtf, sqrtl - square root function

**Optional further reading (internet required):**

- [C reference: floating-point limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: mathematical functions](https://en.cppreference.com/w/c/numeric/math.html)

Native source: `native/examples/c-guarantees-10/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-10 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

