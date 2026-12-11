# Chapter 2: Values, types, and expressions

Part 1: Learn the language. Teaching baseline: C17.

Choose types for the values your program uses. Learn how assignments store results, how C calculates expressions, and what happens at the limits of an integer type.

## Outcomes

- Choose and initialize basic C17 types with matching printf formats.
- Predict which variables change after an assignment.
- Predict integer division, precedence, and casts before executing.
- Distinguish defined unsigned wrap from undefined signed overflow.

## 2.1 Integers, floating-point numbers, characters, and Boolean values

A type tells C what kind of value an object can hold and which operations are available. Choose a type that fits what the value means and the range you need.

`int` holds whole numbers. `double` holds floating-point numbers, which can represent or approximate fractions. `char` is an integer type used for character-sized storage. Use single quotes for a character constant such as `'A'`. In C17, `<stdbool.h>` provides `bool`, `true` and `false`.

### main.c

```c
#include <stdio.h>
#include <stdbool.h>

int main(void) {
    int count = 7;
    double distance = 2.5;
    char letter = 'A';
    bool ready = true;
    printf("%d %.1f %c %d\n", count, distance, letter, ready);
    double tenth = 0.1;
    printf("rounded: %.1f\n", tenth);
    printf("more digits: %.17f\n", tenth);
    return 0;
}
```

**Predict before running:** Which value will each format display on the first line?

Output:

```text
7 2.5 A 1
rounded: 0.1
more digits: 0.10000000000000001
```

The bool argument converts to int for printf, so true appears as 1 and false appears as 0. The next two calls print the same stored tenth with different numbers of decimal places. On this target, double stores binary fractions. It represents 2.5 exactly and approximates 0.1. Printing more digits exposes the approximation without changing the stored value. [Part 7 explores floating-point rounding](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/8).

**How the first printf displays each field**

| Declaration | Format | Console |
| --- | --- | --- |
| int count = 7 | %d | 7 |
| double distance = 2.5 | %.1f | 2.5 |
| char letter = 'A' | %c | A |
| bool ready = true | %d | 1 |

**Watch for:** The format string does not convert an incorrectly typed argument into the expected type. For example, passing a double to %d is not a safe shortcut.

**Check:** Which format is appropriate for printing a double with one decimal place?

1. %d
2. %.1f
3. %c

<details><summary>Answer</summary>

%.1f. The f conversion expects a double; .1 requests one digit after the decimal point.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/values/1). In main.c, change ready from true to false.
Predict which of the four first-line fields will change, then choose Run code.
Check that field in Console.

**Extend the example:** Change tenth from 0.1 to 0.5. Predict the rounded: and more digits: lines, then choose Run code. Use those lines to explain why extra printed digits can expose an approximation. Then keep ready false, set count to 9, distance to 4.0 and letter to B in single quotes. Predict the four first-line fields, run, and check the order, letter and decimal precision.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- Course notes: arithmetic types (included in the explanation above) — Compare integer ranges, signedness, and floating-point types.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: arithmetic types](https://en.cppreference.com/w/c/language/arithmetic_types.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

**Use the documentation (optional):** Which argument type does printf expect for %d, and which type does %f receive?

<details><summary>Compare your answer</summary>

%d receives int. printf’s %f receives double; a float argument is promoted to double. Input functions such as scanf have different contracts.

</details>

Native source: `native/examples/values-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=values-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 2.2 Variables, initialization, and constants

A variable is a name you use to access a stored value. Initialization gives an object its starting value at its declaration. Assignment changes the value of an object that can be modified.

Give local variables starting values when possible. `int quantity = 3;` initializes quantity to 3. With `int quantity;` inside main, assign a value before reading quantity. `const int unit_price = 7;` gives the price a fixed value. The compiler can diagnose a later assignment to that const object.

### main.c

```c
#include <stdio.h>

int main(void) {
    const int unit_price = 7;
    int quantity = 3;
    int total = unit_price * quantity;
    quantity = 4;
    printf("%d %d\n", total, quantity);
    return 0;
}
```

**Predict before running:** What will the original program print for total and quantity?

Output:

```text
21 4
```

total is calculated when its initializer runs. It stores 21; it is not a formula that automatically tracks quantity. Assigning 4 to quantity changes that object only. The later printf therefore prints the old calculated total and the new quantity. To update total, evaluate the multiplication and assign again.

**Stored values after each statement in the original main.c**

| Statement | unit_price | quantity | total |
| --- | --- | --- | --- |
| const int unit_price = 7; | 7 | — | — |
| int quantity = 3; | 7 | 3 | — |
| int total = unit_price * quantity; | 7 | 3 | 21 |
| quantity = 4; | 7 | 4 | 21 |

**Watch for:** Use = to assign and == to compare. The statement total = quantity; copies the current value of quantity into total. A later assignment to quantity leaves total unchanged.

**Check:** After int a = 2; int b = a; a = 5; what value does b hold?

1. 2
2. 5

<details><summary>Answer</summary>

2. b received a copy of the value 2 when it was initialized. The later assignment changes only a.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/values/2). In main.c, add total = unit_price * quantity; on the line after quantity = 4;.
Predict both numbers, then choose Run code.
Compare Console with your prediction. Which statement recalculated total?

**Extend the example:** After restoring the starter, add unit_price = 8; immediately before printf. Choose Run code and find the const assignment error in Compiler and execution messages. Remove that line, run again and check for the original output.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: initialization (included in the explanation above) — Find the rules for explicit initializers and omitted aggregate members.
- Course notes: arithmetic types (included in the explanation above) — Compare integer ranges, signedness, and floating-point types.

**Optional further reading (internet required):**

- [C reference: initialization](https://en.cppreference.com/w/c/language/initialization.html)
- [C reference: arithmetic types](https://en.cppreference.com/w/c/language/arithmetic_types.html)

Native source: `native/examples/values-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=values-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 2.3 Operators and precedence

An expression combines values and operators to compute a result. Parentheses make grouping explicit; they are often clearer than expecting a reader to remember every precedence rule.

Multiplication, division and remainder group more tightly than addition and subtraction. Parentheses let you choose a different grouping. With two integer operands, division discards the fractional part toward zero. For example, 7 / 2 gives 3, and 7 % 2 gives the remainder 1 because 7 = 3 × 2 + 1. An integer divisor must be nonzero.

### main.c

```c
#include <stdio.h>

int main(void) {
    printf("%d %d\n", 7 / 2, 7 % 2);
    printf("%d %d\n", 2 + 3 * 4, (2 + 3) * 4);
    return 0;
}
```

**Predict before running:** What quotient and remainder do 7 / 2 and 7 % 2 give? What does each grouping on the second line give?

Output:

```text
3 1
14 20
```

The first line gives the quotient and remainder when 7 is divided by 2. On the second line, 2 + 3 * 4 groups as 2 + (3 * 4), giving 14. In (2 + 3) * 4, the grouped sum is 5, giving 20. The next lesson shows how to keep the fractional part of a quotient.

**Watch for:** With two int operands, / discards the fraction: 7 / 2 is 3, not 3.5. The next lesson shows how to keep the fractional part.

**Check:** What does printf("%d %d\n", 2 + 12 / 5, 17 % 5); print?

1. 4 2
2. 2 2
3. 4.4 3

<details><summary>Answer</summary>

4 2. Division groups before addition, and integer division gives 12 / 5 = 2, so 2 + 2 is 4. Because 17 = 3 × 5 + 2, 17 % 5 is 2.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/values/3). In main.c, change 7 / 2 to 9 / 4 and 7 % 2 to 9 % 4.
Predict the quotient and remainder, then choose Run code.
Read the first Console line. Multiply the quotient by 4 and add the remainder: do you get 9?

**Extend the example:** In the first printf, change the two 9 operands to -9. Predict the quotient and remainder, then run. Check that quotient × 4 + remainder reconstructs -9 even when the quotient is truncated toward zero.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.

**Optional further reading (internet required):**

- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)

Native source: `native/examples/values-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=values-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 2.4 Conversions and casts

C converts values when types differ, but the point at which a conversion happens matters. Converting a completed integer result cannot recover a fraction that integer division already discarded.

When arithmetic mixes an int and a double, C converts the int to double before the calculation. A cast explicitly requests a conversion. In (double)7 / 2, the conversion applies to the first operand. In (double)(7 / 2), it applies to the result of the integer division. [Part 7 covers integer promotions and mixed signedness](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/4).

### main.c

```c
#include <stdio.h>

int main(void) {
    double fractional = (double)7 / 2;
    double truncated = 7 / 2;
    printf("%.1f %.1f\n", fractional, truncated);
    return 0;
}
```

**Predict before running:** What does each division produce before assignment to double?

Output:

```text
3.5 3.0
```

fractional receives 3.5 because the cast converts 7 to double before the division. truncated receives 3.0 because integer division has already produced 3; converting that result cannot bring back the fraction.

**When the quotient acquires its type**

| Expression | Division result | Stored double |
| --- | --- | --- |
| (double)7 / 2 | double 3.5 | 3.5 |
| (double)(7 / 2) | int 3 | 3.0 |
| 7 / 2 | int 3 | 3.0 |

**Watch for:** Changing the type of the receiving variable does not help: double half = 7 / 2; stores 3.0, because the right-hand side is evaluated as int division first.

**Check:** Given int total = 7, count = 2;, which expression gives 3.5?

1. (double)(total / count)
2. (double)total / count
3. total / count * 1.0

<details><summary>Answer</summary>

(double)total / count. Converting total before dividing makes the division use double, so the fraction is kept. The other two divide two ints first, which gives 3.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/values/4). In main.c, replace the initializer of fractional with (double)(7 / 2). Predict both numbers, then choose Run code.
Replace that initializer with 7.0 / 2. Predict, then choose Run code.
For each version, name the type of the operands at the moment of division.

**Extend the example:** In main.c, add int a = 3; and int b = 4; before printf. Set fractional = ((double)a + b) / 2; immediately before printf. Predict the first field and run. Explain how changing an operand before division preserves the fraction.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: conversions (included in the explanation above) — Check integer promotions, usual arithmetic conversions, and narrowing.

**Optional further reading (internet required):**

- [C reference: conversions](https://en.cppreference.com/w/c/language/conversion.html)

Native source: `native/examples/values-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=values-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 2.5 Integer ranges, signed overflow, and unsigned arithmetic

C integer types represent finite ranges. Arithmetic on unsigned int wraps modulo one more than UINT_MAX. If an ordinary int calculation produces a value outside its range, C leaves the behavior undefined.

`<limits.h>` supplies `INT_MIN`, `INT_MAX` and `UINT_MAX`. Those limits describe values. Check signed arithmetic before evaluating an expression whose result might overflow. Defined unsigned wrap can still give an unintended array index or allocation size. [Part 7 develops checked integer arithmetic](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/6).

### Unsigned wrap and signed overflow are different

Only the unsigned result is defined to wrap modulo its type’s range.

Adding unsigned 1 to UINT_MAX yields unsigned zero by modular arithmetic. Evaluating signed INT_MAX plus signed 1 exceeds the signed int range and has undefined behavior. Do not evaluate that signed expression to test whether it overflowed; check beforehand.

No particular int width is assumed.

### main.c

```c
#include <stdio.h>
#include <limits.h>

int main(void) {
    unsigned int value = 0;
    value -= 1;
    printf("%d\n", value == UINT_MAX);
    return 0;
}
```

**Predict before running:** Will subtracting one from unsigned zero make the comparison true?

Output:

```text
1
```

value starts at unsigned zero. Subtracting one produces UINT_MAX. The comparison is true, so printf displays 1. C guarantees that result for unsigned int arithmetic. Undefined signed overflow provides no guaranteed result to check.

**Illustrative 4-bit unsigned range, 0 through 15. The actual unsigned int uses its own range.**

| Start | Subtract | Wrapped value |
| --- | --- | --- |
| 0 | 1 | 15 |

**Watch for:** Unsigned wrap is defined but can still be a bug: a count or index computed as 0u - 1 becomes UINT_MAX, a huge value, not -1. Check before subtracting from an unsigned value that might be zero.

**Check:** On one machine, the int calculation INT_MAX + 1 printed -2147483648. What does that show?

1. Signed int always wraps to INT_MIN
2. Nothing guaranteed: the behavior is undefined, so another build may differ

<details><summary>Answer</summary>

Nothing guaranteed: the behavior is undefined, so another build may differ. An observed result of undefined behavior is not a language rule. A different compiler or optimization level may produce something else.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/values/5). In main.c, change value -= 1; to value -= 2;. Predict whether value == UINT_MAX is still true, then choose Run code.
Change the comparison to value == UINT_MAX - 1. Predict, then choose Run code.
Use the 4-bit table: what would 0 − 2 give there, and how does that explain both Console results?

**Extend the example:** Add printf("%u %u\n", value, UINT_MAX); before return 0; to compare the actual unsigned values. Then add printf("int bytes=%zu bits per byte=%d max=%d\n", sizeof(int), CHAR_BIT, INT_MAX);. Run and identify the storage size in C bytes, the bits per C byte and the largest int on this target.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

Native source: `native/examples/values-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=values-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

Calculate an integer total and a fractional share from the same amount.

### Calculate a total and a share

Edit `native/exercises/numbers.c`, then run:

```sh
make exercise EXERCISE=numbers
```

Chapter workspace command: `make chapter CHAPTER=values`.

Generated from dist/part1.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/values
