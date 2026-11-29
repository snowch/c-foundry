# Chapter 32: What C guarantees

Part 7: Writing portable C. Teaching baseline: C17.

Review C17 rules for behavior and objects, then validate integer conversions and arithmetic before evaluation, and finally establish floating-point target assumptions. Distinguish language guarantees, documented implementation choices, allowed unspecified choices and observed compiler/CPU behavior. The checked arithmetic workshop uses an independent arbitrary-precision oracle; the floating examples run natively under their stated binary64/rounding contract, not invalid executable demonstrations.

## Outcomes

- Classify defined, implementation-defined, unspecified, and undefined behavior.
- Respect object lifetime, effective types, and alignment.
- Compare optimized builds only on valid programs.
- Validate signed/unsigned comparisons and narrowing before values change meaning.
- Reject overflow, invalid division/remainder, and unrepresentable negation before evaluating them.
- Choose a floating-point error policy for rounding, NaN, infinity, and underflow.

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

## 32.2 Integer representation, alignment, object lifetime, and aliasing

Typed access needs a live object, correct type/alignment and valid bounds. Representation bytes are not a cast-created object.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

memcpy copies sizeof source representation bytes between a uint32_t object and an unsigned-char array, then into a compatible existing uint32_t object. Character-type access can inspect object representation. A cast does not turn a declared character array into a uint32_t object; incompatible typed lvalues, incorrect alignment, expired lifetime and out-of-bounds access are separate problems. Copying the valid representation back into an existing compatible object is safe here; arbitrary bytes need not represent a valid value of another type. Allocated storage has its own effective-type rules distinct from declared arrays.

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
  uint32_t source = UINT32_C(0x12345678), copy = 0;
  unsigned char bytes[sizeof source];
  memcpy(bytes, &source, sizeof bytes);
  memcpy(&copy, bytes, sizeof copy);
  printf("roundtrip=%d bytes=%zu\n", copy == source, sizeof bytes);
  return 0;
}
```

**Predict before running:** Does the byte copy require treating the unsigned-char array as a uint32_t object?

Output:

```text
roundtrip=1 bytes=4
```

On the eight-bit-byte uint32_t targets the valid representation is four bytes and the round trip preserves its value. bytes=4 counts storage bytes, not native byte order. The explicit file codec elsewhere specifies byte order independently.

**Watch for:** A byte-for-byte native representation round trip is not a portable external file encoding.

**Check:** Why avoid reading the unsigned-char bytes array by casting it to uint32_t *?

1. memcpy cannot copy integer values
2. Alignment and object-type requirements may not be satisfied

<details><summary>Answer</summary>

Alignment and object-type requirements may not be satisfied. memcpy transfers representation bytes without requiring a misaligned typed access.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/2). Change source from 0x12345678 to 0x12345679. Predict roundtrip=1 bytes=4. Add for (size_t i=0;i<sizeof bytes;++i) printf("%02x ",(unsigned)bytes[i]); then puts(""); before return to inspect actual representation bytes on this target. Do not infer a universal native byte order.

**Extend the example:** Draw a conceptual lifetime/alignment picture of the original typed object, byte array and destination. Explain why the array bounds and declared destination type matter without dereferencing an invalid cast.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read memcpy(3)](../../manuals/memcpy.3.txt) (included) — Check byte counts, valid object ranges, and the non-overlap requirement.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/c-guarantees-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 32.3 Why code can behave differently under optimization

A compiler may transform valid code while preserving required observable behavior and implementation contract; undefined behavior is not such a contract.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

The unsigned wrap and sum of 1 through 4 have required results under the supported C17 uint32_t target. Optimization can replace the loop with a constant or change instructions: source-level intermediate objects need not remain visible in assembly. Unspecified choices may still differ. Compare native -O0 and -O2 builds of identical source. If another program unexpectedly changes behavior, first review bounds, initialization, lifetime, aliasing and synchronization rather than assume a compiler defect.

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
  uint32_t x = UINT32_MAX;
  x += UINT32_C(1);
  unsigned sum = 0;
  for (unsigned i = 1; i <= 4; ++i)
    sum += i;
  printf("wrapped=%" PRIu32 " sum=%u\n", x, sum);
  return 0;
}
```

**Predict before running:** Which printed values are required even if the optimizer folds the loop?

Output:

```text
wrapped=0 sum=10
```

The source prints wrapped=0 sum=10. The native example uses its declared compiler flags; the inline runner has a configured C17 toolchain. Printed results do not show which instructions ran. Inspect actual assembly separately.

**Watch for:** Turning optimization off can hide a defect without fixing it.

**Check:** What should be checked first after an optimization-sensitive failure?

1. Lifetime, bounds, aliasing, initialization, and synchronization
2. Whether -O0 appears to work

<details><summary>Answer</summary>

Lifetime, bounds, aliasing, initialization, and synchronization. A valid source contract is the basis for expecting preserved behavior.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/3). Change x += UINT32_C(1) to x += UINT32_C(2). Predict wrapped=1 sum=10. Run; Restore before the following native comparison so both builds use identical source.

**Extend the example:** In Browser Linux from ~/work/c-foundry run mkdir -p .build/optimization. Compile and run gcc -std=c17 -O0 native/examples/c-guarantees-3/main.c -o .build/optimization/o0 then ./.build/optimization/o0. Repeat gcc -std=c17 -O2 native/examples/c-guarantees-3/main.c -o .build/optimization/o2 then ./.build/optimization/o2. Generate assembly with gcc -std=c17 -O0 -S native/examples/c-guarantees-3/main.c -o .build/optimization/o0.s and the corresponding -O2 command to .build/optimization/o2.s. Use cat on both files and compare main’s actual instructions and output; a compiler may fold the loop. Record compiler/target, not timing.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/c-guarantees-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 32.4 Signed/unsigned comparisons and integer promotions

Identify integer promotions and usual arithmetic conversions before comparing values.

For int and unsigned int of the same rank the int converts to unsigned; -1 becomes UINT_MAX, so the comparison against unsigned1 is false. The explicit cast here illustrates that conversion without a warning. To compare mathematical values, handle negative first, otherwise convert nonnegative operands to uintmax_t. Index validation rejects negative and checks the bound. uint8_t values 0–255 fit int on conforming C17 targets where uint8_t exists, so the two operands promote to int before addition; conversion back to uint8_t narrows separately. Other mixed-rank combinations depend on representable ranges.

### main.c

```c
#include <stdio.h>
#include <stdbool.h>
#include <limits.h>
#include <stdint.h>
#include <stddef.h>

bool mathematical_less(int signed_value,unsigned limit){
  return signed_value<0||(uintmax_t)signed_value<(uintmax_t)limit;
}
bool valid_index(int signed_value,size_t count){
  return signed_value>=0&&(uintmax_t)signed_value<(uintmax_t)count;
}
int main(void) {
  int signed_value=-1;
  unsigned limit=1;
  unsigned converted=(unsigned)signed_value;
  size_t count=3;
  uint8_t a=250,b=10;
  int promoted=a+b;
  printf("converted_less=%d mathematical_less=%d valid_index=%d\n",
         converted<limit,mathematical_less(signed_value,limit),valid_index(signed_value,count));
  printf("promoted_sum=%d narrowed_sum=%u\n",promoted,(unsigned)(uint8_t)promoted);
  return 0;
}
```

**Predict before running:** What type holds the sum of the two uint8_t operands before narrowing?

Output:

```text
converted_less=0 mathematical_less=1 valid_index=0
promoted_sum=260 narrowed_sum=4
```

signed_value=-1 converts to UINT_MAX, but the mathematical less helper returns true and index helper rejects it. Separately uint8_t 250 and 10 promote to int, sum260, then narrow modulo256 to4.

### Conversion can happen before or after arithmetic

Which conversion turns −1 into an unsigned value, and which turns 260 into 4?

The starter explicitly casts int minus one to unsigned int, producing UINT_MAX. Comparing that value with unsigned one is false; an uncast mixed comparison would apply the same conversion here. In the uint8_t example, 250 and 10 are added as int to produce 260, then conversion back to uint8_t produces 4 modulo 256. The narrowing occurs after the addition.

This example has uint8_t and an int type that represents all its values. UINT_MAX depends on unsigned int width; signed overflow has different rules.

**Watch for:** Casting a negative index to size_t does not validate it. Also, signed/unsigned rules depend on rank and representability; a wider signed type can sometimes represent every value of the unsigned operand.

**Check:** On the course’s targets, what is the type of the addition result for two uint8_t operands?

1. uint8_t, so addition itself must wrap at 255
2. int after integer promotion

<details><summary>Answer</summary>

int after integer promotion. An int can represent every uint8_t value on the supported targets, so both operands promote to int before addition.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/4). Change signed_value=-1 to signed_value=1. Predict converted_less=0 mathematical_less=0 valid_index=1. Restore. Change b=10 to b=5 in a separate run; expect promoted_sum=255 narrowed_sum=255. Explain the separate conversion steps.

**Extend the example:** Use make check-numeric for independent negative, endpoint, index==count and unsigned bound cases. The signed-to-unsigned cast is defined, but can produce the wrong mathematical comparison if not guarded.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: conversions (included in the explanation above) — Check integer promotions, usual arithmetic conversions, and narrowing.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: conversions](https://en.cppreference.com/w/c/language/conversion.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

**Use the documentation (optional):** Does an unsigned operand always convert a signed operand to unsigned, regardless of their ranks and ranges?

<details><summary>Compare your answer</summary>

No. Integer promotions and the usual arithmetic conversions depend on rank and representable range. Work through the types and values before deciding how the comparison is evaluated.

</details>

Native source: `native/examples/c-guarantees-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 32.5 Narrowing conversions and range-checked casts

A cast asks for a conversion; it does not promise that the converted value retains the original meaning. Validate a destination’s range before narrowing.

An ordinary integer conversion to an unsigned type gives the value modulo destination maximum plus one. C17 signed conversion of an unrepresentable integer has an implementation-defined outcome or signal; C23 specifies a congruent destination-width value for ordinary integer narrowing, not permission for signed arithmetic overflow. to_signed_char checks representability before assigning to a live output object. This fixture explicitly requires eight-bit bytes and signed char range -128..127; its adjacent int values are representable. Floating-to-integer conversion has different rules and needs finite/truncated representability checks.

### Check the destination range before converting

A defined conversion can still violate the application’s input policy.

For an implementation providing uint8_t, the representable range is zero through 255. A checked conversion accepts input 200 and converts it. It rejects input 300 before casting. Converting 300 directly to uint8_t would produce 44 modulo 256; rejection is the checked API’s chosen contract.

This assumes uint8_t exists. It is not a claim that every narrowing conversion is undefined.

### main.c

```c
#include <stdio.h>
#include <stdbool.h>
#include <limits.h>
#include <stdint.h>

bool to_signed_char(int value,signed char *out){
  if(value<SCHAR_MIN||value>SCHAR_MAX)return false;
  *out=(signed char)value;return true;
}
int main(void) {
  _Static_assert(CHAR_BIT==8&&SCHAR_MIN==-128&&SCHAR_MAX==127,"eight-bit signed char fixture");
  signed char out=7;
  bool accepted=to_signed_char(130,&out);
  printf("unsigned_narrow=%u signed_rejected=%d output=%d\n",(unsigned)(uint8_t)260,!accepted,(int)out);
  out=7;bool low=to_signed_char(SCHAR_MIN,&out);int low_value=out;
  out=7;bool high=to_signed_char(SCHAR_MAX,&out);
  printf("low_accepted=%d low=%d high_accepted=%d high=%d\n",low,low_value,high,(int)out);
  out=7;bool below=to_signed_char(SCHAR_MIN-1,&out);bool below_kept=out==7;
  out=7;bool above=to_signed_char(SCHAR_MAX+1,&out);
  printf("below_rejected=%d below_preserved=%d above_rejected=%d above_preserved=%d negative_unsigned=%u\n",
         !below,below_kept,!above,out==7,(unsigned)(uint8_t)-1);
  return 0;
}
```

**Predict before running:** What output value remains when a checked signed narrowing rejects?

Output:

```text
unsigned_narrow=4 signed_rejected=1 output=7
low_accepted=1 low=-128 high_accepted=1 high=127
below_rejected=1 below_preserved=1 above_rejected=1 above_preserved=1 negative_unsigned=255
```

260 narrows to uint8_t 4; 130 rejects before signed conversion, preserving 7. Separate sentinel calls verify both resulting endpoint values and preservation immediately outside the range. Negative -1 converted to uint8_t gives255.

**Watch for:** Checking whether a value fits after casting it checks the already changed value. Unsigned-to-signed, integer-to-floating, and floating-to-integer conversions also have distinct rules; the integer narrowing rule is not a universal conversion policy.

**Check:** When should a range check for a narrowing conversion run?

1. Before converting, using the original value
2. After converting, using only the narrowed value

<details><summary>Answer</summary>

Before converting, using the original value. The original information may be lost or the conversion may already have triggered an invalid or implementation-defined result.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/5). Change the first to_signed_char(130,&out) input to SCHAR_MAX. Predict signed_rejected=0 output=127; all independent endpoint and adjacent rejection fields stay unchanged. Run.

**Extend the example:** Use a fresh sentinel for each case; make check-numeric compares the actual helper’s outputs with independent signed-char range expectations. Do not infer application correctness from a representational conversion.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: conversions (included in the explanation above) — Check integer promotions, usual arithmetic conversions, and narrowing.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: conversions](https://en.cppreference.com/w/c/language/conversion.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/c-guarantees-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 32.6 Checked addition, subtraction, and multiplication

Reject an unrepresentable signed result before evaluating the operation. Checking for wrap after signed overflow is too late.

Check signed addition before evaluation: b>0 rejects a>INT_MAX-b; b<0 rejects a<INT_MIN-b. Subtraction uses a<INT_MIN+b for b>0 and a>INT_MAX+b for b<0. Each branch’s bound arithmetic is itself representable. For nonzero multiplication the sign branches compare against a safe division bound before multiplying; zero is representable. Each helper writes only on success through a valid writable int. None needs a wider signed type. These are C17 guards, not post-overflow checks.

### Unsigned wrap and signed overflow are different

Only the unsigned result is defined to wrap modulo its type’s range.

Adding unsigned 1 to UINT_MAX yields unsigned zero by modular arithmetic. Evaluating signed INT_MAX plus signed 1 exceeds the signed int range and has undefined behavior. Do not evaluate that signed expression to test whether it overflowed; check beforehand.

No particular int width is assumed.

### main.c

```c
#include <stdio.h>
#include <stdbool.h>
#include <limits.h>
#include <stdint.h>
#include <stddef.h>

bool checked_add(int a,int b,int *out){
    if((b>0&&a>INT_MAX-b)||(b<0&&a<INT_MIN-b))return false;
    *out=a+b;return true;
}
bool checked_subtract(int a,int b,int *out){
    if((b>0&&a<INT_MIN+b)||(b<0&&a>INT_MAX+b))return false;
    *out=a-b;return true;
}
bool checked_multiply(int a,int b,int *out){
    if(a>0){if((b>0&&a>INT_MAX/b)||(b<0&&b<INT_MIN/a))return false;}
    else if(a<0){if((b>0&&a<INT_MIN/b)||(b<0&&a<INT_MAX/b))return false;}
    *out=a*b;return true;
}

int main(void) {
    int value=77;bool added=checked_add(INT_MAX,1,&value);
    printf("add_rejected=%d preserved=%d\n",!added,value==77);
    value=77;
    bool subtracted=checked_subtract(INT_MIN,1,&value);
    printf("subtract_rejected=%d preserved=%d\n",!subtracted,value==77);
    value=77;
    bool multiplied=checked_multiply(-7,6,&value);
    printf("multiply_accepted=%d result=%d\n",multiplied,value);
    return 0;
}
```

**Predict before running:** Which sign branch guards multiplication of INT_MAX and 2?

Output:

```text
add_rejected=1 preserved=1
subtract_rejected=1 preserved=1
multiply_accepted=1 result=-42
```

INT_MAX+1 and INT_MIN-1 are rejected before the operation, with independently reset sentinel77 retained. The negative-by-positive product -7×6 passes its lower bound and writes -42. The fixture is not exhaustive; the native arbitrary-precision oracle checks more cases.

**Nonzero multiplication guards matching the helper**

| a sign / b sign | Reject before multiply |
| --- | --- |
| positive / positive | a > INT_MAX / b |
| positive / negative | b < INT_MIN / a |
| negative / positive | a < INT_MIN / b |
| negative / negative | a < INT_MAX / b |

**Watch for:** A test such as a+b<a may itself already execute undefined signed overflow. A larger integer type is useful only when its range is actually sufficient for the operands and intermediate result.

**Check:** Can a signed-overflow check safely evaluate a+b first and inspect the result?

1. Yes, if the result is stored immediately
2. No, the guard must run before the overflowing expression

<details><summary>Answer</summary>

No, the guard must run before the overflowing expression. Undefined behavior has already occurred once the unrepresentable signed operation is evaluated.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/6). Change only checked_multiply(-7,6,&value) to checked_multiply(INT_MAX,2,&value). Predict multiply_accepted=0 result=77. Restore and try zero, INT_MIN×1, INT_MAX×1 and opposite signs in separate runs. Keep the sentinel for rejection.

**Extend the example:** Run make check-numeric in Browser Linux. Its independent Python integer oracle checks the actual lesson helpers and graded reference without evaluating overflowing expectations in C.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/c-guarantees-6.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 32.7 Division, remainder, and negating INT_MIN

Division and remainder require nonzero divisor and a representable quotient. On course two’s-complement int targets INT_MIN/-1 and negation of INT_MIN are unrepresentable.

C17 division truncates toward zero. For representable quotient, a=(a/b)×b+a%b mathematically; a nonzero remainder has the dividend’s sign. Division and remainder both lack defined behavior on zero divisor or unrepresentable quotient. value < -INT_MAX detects the extra negative value without evaluating invalid negation; on a symmetric C17 range it is false for INT_MIN. checked_divrem requires two distinct writable int outputs and writes neither on rejection. Check all statuses before use.

### main.c

```c
#include <stdio.h>
#include <stdbool.h>
#include <limits.h>
#include <stdint.h>
#include <stddef.h>

bool checked_negate(int value,int *out){
    if(value < -INT_MAX)return false;
    *out=-value;return true;
}
bool checked_divrem(int a,int b,int *quotient,int *remainder){
    if(b==0||(b==-1&&a < -INT_MAX))return false;
    int q=a/b,r=a%b;
    *quotient=q;*remainder=r;return true;
}

int main(void) {
    int quotient=77,remainder=88,negated=99;
    bool zero=checked_divrem(7,0,&quotient,&remainder);
    bool zero_kept=quotient==77&&remainder==88;
    quotient=77;remainder=88;
    bool edge=checked_divrem(INT_MIN,-1,&quotient,&remainder);
    bool edge_kept=quotient==77&&remainder==88;
    bool negation=checked_negate(INT_MIN,&negated);
    printf("zero_rejected=%d min_div_rejected=%d min_negate_rejected=%d\n",!zero,!edge,!negation);
    printf("zero_preserved=%d min_div_preserved=%d min_negate_preserved=%d\n",zero_kept,edge_kept,negated==99);
    if(!checked_divrem(-7,3,&quotient,&remainder))return 1;
    printf("quotient=%d remainder=%d\n",quotient,remainder);
    return 0;
}
```

**Predict before running:** Which sign does a nonzero remainder take?

Output:

```text
zero_rejected=1 min_div_rejected=1 min_negate_rejected=1
zero_preserved=1 min_div_preserved=1 min_negate_preserved=1
quotient=-2 remainder=-1
```

On the stated target, all three exceptional calls reject and their reset sentinels remain 77,88,99. The separate successful -7/3 call writes quotient -2, remainder -1; (-2)×3+(-1)=-7.

**Watch for:** Replacing division with remainder does not make the INT_MIN/-1 case safe. Also, abs(INT_MIN) has the same representability problem when the positive result cannot fit in int.

**Check:** On these targets, is INT_MIN % -1 valid just because the mathematical remainder is zero?

1. No: the unrepresentable quotient also makes % invalid
2. Yes: only division can overflow

<details><summary>Answer</summary>

No: the unrepresentable quotient also makes % invalid. C defines both operations in terms of a representable quotient; the exceptional pair invalidates both.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/7). Change only checked_divrem(-7,3,...) to checked_divrem(7,-3,...). Predict quotient=-2 remainder=1. Restore between runs and also test -7/-3 and 7/3. Keep the rejection sentinel checks and explain the bounded mathematical identity.

**Extend the example:** make check-numeric exercises the actual helper for all sign combinations, INT_MIN/1, -INT_MAX negation and output preservation using independent arbitrary-precision arithmetic.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/c-guarantees-7.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=c-guarantees-7 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## Chapter practice

Edit `native/exercises/arithmetic.c`, then run:

```sh
make exercise EXERCISE=arithmetic
```

## Build it yourself

Test checked integer interfaces and document actual floating-point target behavior.

1. Choose Open Browser Linux below and run make check-numeric (read the independent fixture expectations with cat tools/check_numeric.py). It compares the graded arithmetic reference and the actual lesson helpers against independent Python integer expectations, including all operand signs, endpoints, narrowing, invalid division/remainder and output sentinels.
2. Complete the linked checked arithmetic exercise using the guards and test all provided cases; independent oracle evidence is separate from graded output.
3. Run the native c-guarantees-8, -9 and -10 examples in Browser Linux, including the documented edits. Record exact target/flags, verified stored midpoint, runtime classifications, finite parser policy and tolerance domain. Do not execute undefined operations or claim all IEEE behavior.

### Check your work

- Reject before arithmetic or unrepresentable conversion, preserve the caller output on failure.
- Compare independent arbitrary-precision integer results and actual native floating categories under the stated contract.

Audit command (checks the documented portable target, not every extension):

```sh
make check-numeric
```

Chapter workspace command: `make chapter CHAPTER=c-guarantees`.

Generated from dist/part7.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/c-guarantees
