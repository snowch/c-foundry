# Chapter 4: Functions and program structure

Part 1: Learn the language. Teaching baseline: C17.

Give computations names so you can call them from other parts of a program. Follow arguments and return values, compare how long local objects exist, and test results independently of input and output. Return to the manual reading map to distinguish fixed parameters from a variable number of arguments.

## Outcomes

- Write a prototype, definition, and call with a clear return value.
- Explain parameter copies, local scope, and persistent static storage.
- Decompose and test small computations using representative boundaries.
- Read an ellipsis in a prototype, identify promoted argument types and test a bounded variadic contract.

## 4.1 Parameters, return values, and prototypes

A function is a named piece of code that can receive values and return a result. A call supplies arguments, runs the function body and returns control to the caller.

A function definition includes its body. A declaration tells the compiler the function’s name and type. A prototype is a declaration that specifies parameter types. In `int twice(int value)`, value is the parameter, and int is both its type and the return type. The call `twice(21)` supplies the argument 21. In C17, use `void` in the parameter list to declare a function that takes no arguments. Return to [the manual reading map](https://snowch.github.io/c-foundry/#/chapter/first-program/6) and open [printf(3), SYNOPSIS](https://snowch.github.io/c-foundry/#/manual/printf.3/SYNOPSIS). Its ellipsis (...) follows the fixed format parameter and allows additional arguments. The header `<stdio.h>` supplies the declaration. The [LIBRARY](https://snowch.github.io/c-foundry/#/manual/printf.3/LIBRARY) section names the standard C library (libc); the usual C compiler driver links it for this kind of program. Read the documented declaration rather than pasting Linux-specific annotations into a C17 program.

### main.c

```c
#include <stdio.h>

int twice(int value) {
    return value * 2;
}

int main(void) {
    printf("%d\n", twice(21));
    return 0;
}
```

**Predict before running:** Which function computes 42 and which function prints it?

Output:

```text
42
```

The argument 21 initializes the parameter value. The body computes 42 and returns it. That return value becomes the argument passed to printf. Defining twice above main also declares it before the call; in a larger file, a prototype can appear first and the definition later.

**Read the interface of twice**

| Role | Example |
| --- | --- |
| Return type | int |
| Function name | twice |
| Parameter | int value |
| Argument at the call | 21 |

### Follow the call and the return

- Line 8. Evaluate twice(21) before printf can start. printf needs the value returned from twice. (Argument at the call = 21, Returned value = —)
- Line 3. The call initializes the parameter value to 21. A parameter is a local object the function body can use. (Argument at the call = 21, Returned value = —)
- Line 4. Evaluate value * 2 and return 42 to main. The return statement supplies the result of the call expression. (Argument at the call = 21, Returned value = 42)
- Line 8. printf receives 42 and writes it to Console. twice returns a value. The caller decides what to do with it. (Argument at the call = 21, Returned value = 42)

**Watch for:** A function returning int needs a result on paths where the caller uses it. If twice reaches its closing brace without returning, using that result has undefined behavior. Read warnings about missing returns. The doubling examples use small arguments whose products fit in int.

**Check:** What is the value of twice(4)?

1. 4
2. 8
3. It prints 4 itself

<details><summary>Answer</summary>

8. The function returns 4 * 2. It does not print; printf in the caller handles output.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/functions/1). In main.c, cut the whole twice definition, including both braces. Put int twice(int value); in the old location above main. Paste the definition after main’s closing brace. Predict the result and choose Run code. Explain what the declaration tells the compiler before the call.

**Extend the example:** Define int triple(int value) above main using twice as a pattern. Change the call inside printf to triple(21). Predict the output and run. Keep the argument small enough that multiplying by three fits in int.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: functions (included in the explanation above) — Read declarations, parameter types, and the rules for calling functions.
- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: functions](https://en.cppreference.com/w/c/language/functions.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

**Use the documentation (optional):** Does a function’s return type tell you every error condition or ownership rule?

<details><summary>Compare your answer</summary>

No. The type states the returned value’s type. The function’s documented contract must explain error results, ownership, preconditions, and any side effects.

</details>

Native source: `native/examples/functions-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=functions-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 4.2 Passing arguments by value

C passes arguments by value: a parameter receives a value of its own. Assigning to that parameter does not replace the caller’s variable.

A function parameter is a separate object initialized from the argument value. Changing the parameter leaves the caller’s object unchanged. Return a result and assign it in the caller when the caller needs an update. Part 2 passes addresses so a function can access existing objects. Those addresses are also passed by value. For arguments corresponding to the ellipsis, C applies default argument promotions. A signed char or signed short becomes int; a float becomes double. Other small integer types follow the integer promotion rules, which can yield unsigned int if int cannot represent all their values. The receiving function needs a contract specifying which promoted types to retrieve. These rules describe C values; the machine-call model below illustrates a particular calling convention.

### main.c

```c
#include <stdio.h>

int add_one(int value) {
    value++;
    return value;
}

int main(void) {
    int original = 10;
    int result = add_one(original);
    printf("%d %d\n", original, result);
    return 0;
}
```

**Predict before running:** What will original and result hold after add_one returns?

Output:

```text
10 11
```

value begins at 10 inside add_one, then becomes 11. original in main remains 10. result receives the returned 11. If you instead want original to hold 11, write original = add_one(original). This makes the data flow visible at the call site.

### Changing the parameter leaves original at 10

Follow the value copied to add_one and the result returned to main.

main stores 10 in original. The call copies 10 into the parameter value. add_one increments only that parameter, returns 11, and leaves main’s original at 10. main stores the returned 11 in result, then prints original and result as 10 11.

The arrow represents copying the argument. This diagram illustrates C objects and leaves registers and physical storage unspecified.

**Watch for:** Matching variable names do not create shared storage. A local variable or parameter named original in another function would still be a separate object.

**Check:** Inside add_one, does value++ directly change main’s variable original?

1. Yes
2. No

<details><summary>Answer</summary>

No. The increment changes the parameter copy. Only the returned result is given back.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/functions/2). Run the unchanged main.c. Insert original = result; immediately before printf. Predict and run, then name the statement that changed original. Open Editor tools and choose Restore starter. Replace the result initializer with add_one(20). Predict both numbers and check Console again.

**Extend the example:** Restore the starter. Define add_two above main by adapting add_one. Change the call to add_two(original), predict both numbers, then run. Explain how main could store the returned result back into original.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: functions (included in the explanation above) — Read declarations, parameter types, and the rules for calling functions.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: functions](https://en.cppreference.com/w/c/language/functions.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/functions-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=functions-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 4.3 Scope, lifetime, and storage duration

Where can you use the name count? When does its object exist? Scope answers the first question. Lifetime answers the second.

Scope is the region of source where a name is visible. Storage duration describes how long an object has storage. An ordinary local int has automatic storage duration. Each call creates a new instance for its block. A local static int has static storage duration and exists for the whole program run. Its name is still visible only within its scope. [Chapter 9 covers names and linkage across files](https://snowch.github.io/c-foundry/#/chapter/larger-programs/2). A variadic function uses a local `va_list` from `<stdarg.h>` to track additional arguments. Start it with `va_start` and finish with `va_end` before the function returns. Each independent copy initialized with `va_copy` also needs its own `va_end`. The representation of a va_list is implementation-defined; use these operations rather than trying to inspect or assign its internals.

### Scope entry and object lifetime

An ordinary automatic local object cannot be used after its lifetime ends.

On entry to its associated block, an ordinary non-VLA automatic object’s lifetime begins. Its name follows C scope rules, and a value must be initialized before it is read. Leaving the block ends that object’s lifetime. Keeping a pointer does not extend it.

This models non-VLA automatic objects, not a required physical stack layout. Static and allocated storage have different lifetime rules.

### main.c

```c
#include <stdio.h>

int next_count(void) {
    static int count = 0;
    count++;
    return count;
}

int main(void) {
    printf("%d\n", next_count());
    printf("%d\n", next_count());
    return 0;
}
```

**Predict before running:** What does each call to next_count return, and what happens when you run the whole program again?

Output:

```text
1
2
```

The static count is initialized to zero before program startup. The first call increments it and returns 1. The second call uses that same object and returns 2. An ordinary local initialized to zero on each call would return 1 both times. A fresh run starts with a fresh static count.

**Compare count in one program run**

| Declaration | When initialized | Call 1 | Call 2 |
| --- | --- | --- | --- |
| static int count = 0 | Before program startup | 1 | 2 |
| int count = 0 | Each call | 1 | 1 |

### Follow the shared count across calls

- Line 4. Before startup, initialize the static count to zero. Static storage lasts throughout the program run. (Call = Before main, Stored count = 0)
- Line 5. The first call increments count to 1. The object exists before the call and will still exist after it returns. (Call = First, Stored count = 1)
- Line 10. The first printf writes the returned 1. The caller receives the integer result. count stays in the function’s scope. (Call = First, Stored count = 1)
- Line 5. The second call increments the same count to 2. It starts from the value left by the first call. (Call = Second, Stored count = 2)
- Line 11. The second printf writes the returned 2. The two calls shared one static count for this run. (Call = Second, Stored count = 2)

**Watch for:** An ordinary local object’s lifetime ends when its block exits. [Part 2 explains why saving its address does not keep it alive](https://snowch.github.io/c-foundry/#/chapter/allocation/1).

**Check:** If next_count declares int count = 0 instead of static int count = 0, what does its second call return?

1. 1
2. 2
3. 3

<details><summary>Answer</summary>

1. The automatic local is initialized to zero again on each call.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/functions/3). In next_count in main.c, change static int count = 0; to int count = 0;. Keep both calls in main. Predict the two Console lines and choose Run code. Explain when a new count object is initialized. Choose Restore starter from Editor tools and run again.

**Extend the example:** With the static declaration restored, add a third identical printf call in main. Predict all three lines and run. Run the same version again to check when the sequence resets.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: storage duration and linkage (included in the explanation above) — Separate an object’s lifetime from which declarations name it.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: storage duration and linkage](https://en.cppreference.com/w/c/language/storage_duration.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/functions-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=functions-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 4.4 Decomposing a problem into functions

Split a program into functions when each can do a clear job. Start with a calculation that accepts values and returns a result. Let the caller handle reading and printing.

A rectangle calculator needs two results. Give area and perimeter separate functions that receive width and height. The example supplies fixed dimensions. In the practice, main reads and validates dimensions between 1 and 100, then calls both helpers and formats their results. The format argument to printf tells it which additional arguments to retrieve. Here the two %d conversions require two int values; the callee has no general way to infer arbitrary argument types or their count. Read [DESCRIPTION in printf(3)](https://snowch.github.io/c-foundry/#/manual/printf.3/DESCRIPTION) to confirm the contract. Keep the fixed-signature calculation helpers and leave formatting in main. Later, the strings and pointers lessons explain format strings and the vprintf family in more detail.

### main.c

```c
#include <stdio.h>

int area(int width, int height) {
    return width * height;
}

int perimeter(int width, int height) {
    return 2 * (width + height);
}

int main(void) {
    int width = 3, height = 4;
    printf("area=%d perimeter=%d\n",
           area(width, height), perimeter(width, height));
    return 0;
}
```

**Predict before running:** What will each helper return for a 3 by 4 rectangle?

Output:

```text
area=12 perimeter=14
```

With width 3 and height 4, area returns 12 and perimeter returns 14. Neither helper reads input or prints. Their results are ready before printf displays them. The C language leaves the order of the two argument evaluations unspecified. These helpers do not depend on each other, so either order gives the same result.

**Watch for:** A function name should reveal its result or effect. Document the valid input range too. Arithmetic inside a helper can still overflow when its inputs fall outside that range.

**Check:** Which job belongs in main in this design?

1. Formatting the returned area and perimeter
2. Calculating width * height
3. Calculating 2 * (width + height)

<details><summary>Answer</summary>

Formatting the returned area and perimeter. Keeping I/O at the boundary leaves the computation easy to call and test independently.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/functions/4). In main.c, change width from 3 to 5 and keep height at 4. Predict area= and perimeter= before choosing Run code. In Console, identify which result came from each helper. Implement both helpers in the chapter’s rectangle practice to test them at the supported bounds.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: functions (included in the explanation above) — Read declarations, parameter types, and the rules for calling functions.
- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: functions](https://en.cppreference.com/w/c/language/functions.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/functions-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=functions-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 4.5 Testing functions independently

A function’s contract describes the result it should return for valid inputs. Test ordinary inputs and values near boundaries where its behavior changes.

For maximum(a, b), test a larger first argument, a larger second argument and equal arguments. Include negative values and zero. The `assert` macro from `<assert.h>` checks a condition when assertions are enabled. When the condition is false, the program reports a failure and terminates. Defining `NDEBUG` before including the header disables the checks. Keep input validation and required operations outside assertions. The next helper accepts a count followed by that many int arguments, each between 0 and 100. Counts from 0 through 4 are allowed. It returns -1 for an out-of-range count or value; callers must still supply the stated number and promoted type of arguments. The helper uses a copied va_list to validate all values, then reads the original list to compute the total. A bounded count alone cannot detect missing arguments.

### main.c

```c
#include <stdio.h>
#include <assert.h>
#include <stdarg.h>

int maximum(int a, int b) {
    if (a > b) return a;
    return b;
}

int bounded_total(int count, ...) {
    if (count < 0 || count > 4) return -1;
    va_list values, check;
    va_start(values, count);
    va_copy(check, values);

    int valid = 1;
    for (int i = 0; i < count; i++) {
        int value = va_arg(check, int);
        if (value < 0 || value > 100) valid = 0;
    }
    va_end(check);

    int total = 0;
    if (valid) {
        for (int i = 0; i < count; i++) {
            total += va_arg(values, int);
        }
    }
    va_end(values);
    return valid ? total : -1;
}

int main(void) {
    assert(maximum(5, 2) == 5);
    assert(maximum(-3, 0) == 0);
    assert(maximum(4, 4) == 4);
    puts("checks passed");
    signed char small = 3;
    short medium = 7;
    printf("total=%d\n", bounded_total(2, small, medium));
    printf("zero=%d\n", bounded_total(0));
    printf("limit=%d\n", bounded_total(4, 100, 100, 100, 100));
    printf("rejected=%d\n", bounded_total(5, 1, 2, 3, 4, 5));
    printf("bad value=%d\n", bounded_total(2, 3, 101));
    return 0;
}
```

**Predict before running:** Which of the original assertions exercises each return path? Predict the total, zero, limit, rejected and bad value lines before running. Which traversal reads each argument and which calls return an error?

Output:

```text
checks passed
total=10
zero=0
limit=400
rejected=-1
bad value=-1
```

The assertions check (5, 2), (-3, 0) and (4, 4). With assertions enabled, the puts call runs only after all three pass. These cases give evidence for specific inputs. Inspect both return paths to explain why they work. In bounded_total, va_start initializes values after the fixed count parameter. va_copy initializes check at that same position. Each va_arg retrieves the next argument as the specified promoted type and advances only its own list. The check traversal accepts 3 and 7, and the second traversal retrieves them again. The signed char and short arguments have been promoted to int. The sum cannot exceed 400. The zero case reads no arguments, the invalid count returns before reading any, and the invalid value prevents the sum traversal. Both initialized lists are ended on every path. The two traversals are a teaching example; one pass would suffice for this sum.

**Watch for:** An output check can pass even if a program uses the wrong method. Explain the control flow and input constraints along with the tests you run. Never request a variadic argument of the wrong promoted type or read beyond supplied arguments. The count is a caller contract. Do not try mismatched calls to see what happens; their behavior can be undefined. The vprintf signature accepts a va_list instead of an ellipsis; forwarding format strings and their required types is revisited with pointers and strings.

**Check:** Why should a required increment not be written inside assert?

1. An assertion can be disabled, so the required increment would be skipped
2. assert evaluates the increment and then checks the result even when assertions are disabled
3. assert guarantees that the increment cannot overflow

<details><summary>Answer</summary>

An assertion can be disabled, so the required increment would be skipped. Removing assertions must not remove behavior the program needs.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/functions/5). In main.c, add assert(maximum(-5, -2) == -2); immediately before puts. Predict whether the check passes, then choose Run code. Confirm checks passed in Console. Change the expected result to -5 and run again. Find the failed assertion in Compiler and execution messages. Console may keep the earlier successful output and label it as previous. Restore the expected result to -2 and run again. Then change small from 3 to 8 and medium from 7 to 4. Predict all five numeric output lines before running. For a different transfer, change the first bounded_total call to bounded_total(4, small, 0, medium, 9). Predict the total and run. Restore the starter to recover the original.

**Extend the example:** Restore the starter. Reverse a > b in maximum to a < b, run, and identify the first failed assertion. Repair the comparison. Include limits.h and add assert(maximum(INT_MIN, INT_MAX) == INT_MAX); before puts. Run it. Then add a test with the arguments reversed. For each test, name the return path it covers.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: functions (included in the explanation above) — Read declarations, parameter types, and the rules for calling functions.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: functions](https://en.cppreference.com/w/c/language/functions.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/functions-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=functions-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

The rectangle practice separates calculation from input and output. The loops practice applies the same idea to a running sum. Keep their fixed parameter types: neither task needs an ellipsis. Use the boundary cases to check each helper independently.

### Build a rectangle calculator

Edit `native/exercises/functions.c`, then run:

```sh
make exercise EXERCISE=functions
```

### Variables & loops

Edit `native/exercises/loops.c`, then run:

```sh
make exercise EXERCISE=loops
```

Chapter workspace command: `make chapter CHAPTER=functions`.

Generated from dist/part1.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/functions
