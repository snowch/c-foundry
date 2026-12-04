# Chapter 37: Typed interfaces and composition

Part 7: Writing portable C. Teaching baseline: C17.

Choose typed public interfaces and hide implementation details while inspecting language facilities.

## Outcomes

- Use type-generic selection with single evaluation.
- Explain preprocessing tokens and default argument promotions.
- Use a typed wrapper and actual separate translation units.

## 37.1 Generic selection and macro tokens

A type-generic selection can choose a typed function without evaluating its controlling expression.

_Generic selects an association based on the controlling expression's type, which is not evaluated. Select a function designator, then call with a parenthesized argument exactly once. Function-like macros require care with precedence and repeated evaluation; stringification with # and token pasting with ## operate on preprocessing tokens, not runtime strings.

### main.c

```c
#include <stdio.h>
static int twice_int(int x){return x*2;}
static double twice_double(double x){return x*2.0;}
#define TWICE(x) _Generic((x),int:twice_int,double:twice_double)(x)
#define SPELL(x) #x
#define JOIN(a,b) a##b
int main(void){
    int i=3;
    int result=TWICE(i++);
    int JOIN(row,2)=7;
    printf("generic=%d i=%d double=%.1f\n",result,i,TWICE(1.25));
    printf("token=%s value=%d\n",SPELL(row2),row2);
    return 0;
}
```

**Predict before running:** Predict result and i after the single call.

Output:

```text
generic=6 i=4 double=2.5
token=row2 value=7
```

The controlling expression i++ selects int without executing the increment. The function call evaluates it once, passing the old 3 and incrementing i to 4. Token pasting forms the identifier row2; stringification forms the literal text.

**Watch for:** Do not assume a macro's arguments are evaluated once unless its expansion establishes that. The arithmetic is safe only for the small demonstrated values. Unsupported types have no matching association here; diagnose rather than silently cast.

**Check:** How many times does i++ execute here?

1. Zero
2. One
3. Two

<details><summary>Answer</summary>

One. The controlling expression is unevaluated; the selected call receives the evaluated argument once.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/advanced-interfaces/1). Change i=3 to i=5. Predict generic=10 i=6 while the double and token results stay unchanged.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)

Native source: `native/examples/advanced-interfaces-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=advanced-interfaces-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 37.2 Variadic promotions and typed contracts

Variadic interfaces need an explicit agreement about argument count and promoted types.

A variadic function uses va_start, va_arg and va_end with the types actually passed after default argument promotions. A float promotes to double, and signed char promotes to int because int can represent its range. An unsigned integer type subject to integer promotion promotes to int if every value fits, otherwise to unsigned int. Reading a missing or incompatible argument is not a valid rejection strategy. Prefer a typed array interface when the input count or types are not known at compile time. The bounded wrapper below validates the array length before using the private variadic helper.

### main.c

```c
#include <stdio.h>
#include <stdarg.h>
#include <stddef.h>
static double total_two(int count,...){
    va_list ap;
    va_start(ap,count);
    double sum=0;
    for(int i=0;i<count;++i)sum+=va_arg(ap,double);
    va_end(ap);
    return sum;
}
static int total(const double *a,size_t n,double *out){
    if(n!=2)return 0;
    *out=total_two(2,a[0],a[1]);
    return 1;
}
int main(void){
    double a[]={1.25,2.5},answer=99;
    int ok=total(a,2,&answer);
    printf("ok=%d total=%.2f\n",ok,answer);
    ok=total(a,1,&answer);
    printf("wrong count=%d retained=%.2f\n",ok,answer);
    float x=1.25f;
    printf("promoted float total=%.2f\n",total_two(2,x,2.5));
    return 0;
}
```

**Predict before running:** Predict the accepted and rejected results and explain the promotion.

Output:

```text
ok=1 total=3.75
wrong count=0 retained=3.75
promoted float total=3.75
```

The helper receives exactly two doubles in each valid call; the second call's float is promoted to double. The wrapper rejects an incompatible length before calling the helper and retains the prior answer.

**Watch for:** Do not attempt to discover a variadic argument's type or count by reading past a declared contract. A real public library should expose a typed API, hide private helpers, and validate inputs before handing them off.

**Check:** Why must the typed wrapper reject n=1 before the private call?

1. A variadic reader cannot safely discover missing arguments
2. va_arg always returns zero for missing values
3. A compiler automatically checks runtime count

<details><summary>Answer</summary>

A variadic reader cannot safely discover missing arguments. The caller and callee must agree on the actual supplied arguments; the wrapper establishes that precondition.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/advanced-interfaces/2). Change the second array value from 2.5 to 3.5. Predict total=4.75 and retained=4.75; the separate promotion example is unchanged.

**Extend the example:** Run the separate translation-unit/library checker in the terminal. Inspect the public opaque declaration, private definition and archive linkage; the optional shared-library check identifies only actual supported toolchain output.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)

**Use the documentation (optional):** May a variadic function read an absent argument to reject it?

<details><summary>Compare your answer</summary>

No. Validate the caller contract before the variadic call.

</details>

Native source: `native/examples/advanced-interfaces-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=advanced-interfaces-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Defend the argument and ownership contract of a small C library.

1. Run the generic and variadic original and edited fixtures.
2. Explain rejection before a mismatched call.
3. Build the opaque library and inspect actual link results.

### Check your work

- Check increment and numeric outputs exactly.
- Never execute an invalid variadic call; no unverified shared-library availability.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=advanced-interfaces-1
```

Chapter workspace command: `make chapter CHAPTER=advanced-interfaces`.

Generated from dist/part7.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/advanced-interfaces
