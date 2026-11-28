# Chapter 6: Pointers

Part 2: Understand memory and practical C. Teaching baseline: C17.

Use an address to read or change an object. Follow the stored address as you redirect a pointer, step through array elements and apply const restrictions. This chapter builds on passing arguments by value, array bounds and object lifetime.

## Outcomes

- Distinguish a pointer object, its value, and its live target.
- Pass addresses and pointer-to-pointer outputs deliberately.
- Respect array endpoints, const declarations, and aliasing.

## 6.1 Addresses, dereferencing, and null pointers

A pointer value can identify an object by its address. In this program, p holds an address and value holds an integer.

The expression `&value` obtains the address of value. `int *p = &value;` initializes a pointer to int with that address. In an expression, `*p` accesses the object at the stored address. This is called dereferencing. A null pointer designates no object. Before accessing an object through a pointer, make sure the object is still alive and the access is within bounds.

### main.c

```c
#include <stdio.h>

int main(void) {
    int value = 10;
    int *p = &value;
    *p = 42;
    printf("value=%d\n", value);
    p = NULL;
    printf("null=%d\n", p == NULL);
    return 0;
}
```

**Predict before running:** Which of the two assignments changes the integer, and which changes the pointer?

Output:

```text
value=42
null=1
```

p first holds the address of value. The statement *p = 42; changes value through that address. The first printf reads value directly. Assigning NULL changes the address held in p. value is still alive and contains 42. The second printf reports 1 because p == NULL.

### Follow the pointer and its target

- Line 4. Create value and initialize it to 10. The integer has storage before its address is assigned to p. (p holds = —, value at A = 10)
- Line 5. Store the address of value in p. Dereferencing p can now reach the integer. (p holds = A, value at A = 10)
- Line 6. Write 42 through p. The write changes the integer at A. p still holds A. (p holds = A, value at A = 42)
- Line 7. Print value directly. The previous write through p changed this same integer. (p holds = A, value at A = 42)
- Line 8. Assign NULL to p. p no longer designates value. The integer keeps its value and lifetime. (p holds = NULL, value at A = 42)
- Line 9. Print the result of p == NULL. The comparison tests the pointer value without dereferencing it. (p holds = NULL, value at A = 42)

**Watch for:** Initialize an automatic pointer before reading its value. A usable pointer must designate a live object that the access is allowed to reach. NULL fails that condition, and other pointer values can fail it too.

**Check:** When p points to a live, modifiable int, which statement writes a new value into that int?

1. p = NULL;
2. *p = 42;

<details><summary>Answer</summary>

*p = 42;. The left-hand side *p names the object reached by dereferencing p. The assignment writes to that object.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/pointers/1). In main.c, change *p = 42; to *p = 21;. Predict value= and null=, then choose Run code and compare both Console lines. Explain which assignment changes value and which changes p.

**Extend the example:** With the edit still in place, insert printf("after=%d\n", value); immediately after p = NULL;. Predict the new line and run. Explain how the program can still read value directly.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/pointers-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=pointers-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 6.2 Pointers as function arguments

Passing a pointer still passes a value: the callee receives a copy of an address. That copy can reach a caller-owned object, so writing through it can change that object.

A caller is the function making a call. When main calls `swap(&a, &b)`, the two parameters receive copies of its integers’ addresses. Writing through the parameters reaches the caller’s integers. Start with that call, then trace how `point_to` uses the address of a pointer variable.

### main.c

```c
#include <stdio.h>

void swap(int *a, int *b) {
    int saved = *a;
    *a = *b;
    *b = saved;
}

void point_to(int **destination, int *target) {
    *destination = target;
}

int main(void) {
    int a = 10, b = 42;
    swap(&a, &b);
    int *p = &a;
    point_to(&p, &b);
    printf("%d %d %d\n", a, b, *p);
    return 0;
}
```

**Predict before running:** Which object does point_to update, and which object does the final *p read?

Output:

```text
42 10 10
```

After swap, a contains 42 and b contains 10. p first points to a. In point_to(&p, &b), destination holds the address of p and target holds the address of b. destination has type int **. The assignment through destination stores an int * in main’s p. The third printed number comes from b and is 10. The two ints remain live, modifiable objects for these operations.

### Follow the copied addresses

swap writes to two integers. point_to writes to the pointer p.

In swap, parameters a and b hold the addresses of the two integers in main. Writes through those addresses exchange the integers. In point_to, destination holds the address of main’s p, and target holds the address of main’s b. The assignment changes p so it holds the address of b.

**Watch for:** Assigning a different address to a pointer parameter updates its local copy. To change the caller’s pointer variable, return and assign the pointer, or pass the address of the variable as point_to does.

**Check:** What parameter type allows a helper to replace a caller’s int *?

1. int
2. int *
3. int **

<details><summary>Answer</summary>

int **. The helper needs access to the pointer object itself, through its address.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/pointers/2). In main.c, change point_to(&p, &b) to point_to(&p, &a). Predict the three printed numbers and choose Run code. Explain why only the third number changes.

**Extend the example:** Add *p = 99; immediately after point_to. Predict all three fields and run. Change the second argument back to &b, then predict and run again. Identify which integer gets 99 in each run.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/pointers-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=pointers-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 6.3 Arrays, pointers, and pointer arithmetic

Pointer arithmetic moves in elements of the pointed-to type. It is constrained by the array object involved; it is not permission to inspect arbitrary neighboring memory.

The array values has three int elements. In most expressions, values becomes a pointer to its first element. Adding one to such a pointer advances by one int element. Pointer arithmetic can reach elements of that array and its one-past endpoint. Use the endpoint for comparison or subtraction within the same array. Dereferencing it is outside the array. Subtracting two pointers in that permitted range gives their distance in elements, as ptrdiff_t, if the result is representable. An array parameter such as int a[] is adjusted to a pointer, so pass its length separately.

### main.c

```c
#include <stdio.h>
#include <stddef.h>

int main(void) {
    int values[] = {2, 4, 6};
    int *p = values + 1;
    int *end = values + 3;
    printf("%d %d %td\n", *p, *(p + 1), end - values);
    return 0;
}
```

**Predict before running:** Which elements will *p and *(p + 1) read, and what distance will the program print?

Output:

```text
4 6 3
```

p points to values[1], so *p reads 4. p + 1 points to values[2], so *(p + 1) reads 6. end is one position beyond the last element. The difference end - values is 3 elements, so %td prints 3.

### Three elements and a one-past endpoint

p and p + 1 point to elements. end marks the position after the last element.

The array holds 2 at index 0, 4 at index 1 and 6 at index 2. p points to index 1 and p + 1 points to index 2. end has index position 3. No object occupies that position. Subtracting values from end gives 3 elements.

**Watch for:** Subtracting unrelated pointers or dereferencing the endpoint has undefined behavior. An apparently plausible address is not evidence that an access is valid.

**Check:** For int values[] = {2, 4, 6} and int *end = values + 3, may the program read *end?

1. Yes: it is an endpoint
2. No: it is one past the array

<details><summary>Answer</summary>

No: it is one past the array. The one-past position supports iteration boundaries, not reading another element.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/pointers/3). In main.c, change int *p = values + 1; to int *p = values;. Predict the three fields, then choose Run code. Explain why the first two fields change while end - values stays the same.

**Extend the example:** Add printf("remaining=%td\n", end - p); before return 0;. Compare runs with the two initial positions of p. Explain why the result counts elements.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

**Use the documentation (optional):** May you form a pointer one past an array, and may you dereference it?

<details><summary>Compare your answer</summary>

A one-past pointer can be formed and used within the permitted comparison/arithmetic rules for that array. It does not designate an array element and must not be dereferenced.

</details>

Native source: `native/examples/pointers-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=pointers-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 6.4 const and pointer declarations

A pointer declaration can restrict redirecting the pointer, writing through it, or both. Ask those two questions for read and fixed.

`const int *read` can be redirected, and access through it cannot modify the int. `int *const fixed` keeps its initial address and can write to a modifiable int. `const int *const` imposes both restrictions. A different permitted access path can still change a modifiable object. These restrictions leave object lifetime and allocation ownership separate.

### main.c

```c
#include <stdio.h>

int main(void) {
    int a = 10, b = 20;
    const int *read = &a;
    int *const fixed = &a;
    *fixed = 11;
    read = &b;
    printf("%d %d\n", a, *read);
    return 0;
}
```

**Predict before running:** Which statement changes a, and which statement changes the address read holds?

Output:

```text
11 20
```

fixed points to a and cannot be reassigned. *fixed = 11; changes a. read is redirected to b, which contains 20. The final printf displays 11 and 20. Trying to write through read or reassign fixed violates a type constraint that the compiler must diagnose.

### Const can restrict two different objects

May the pointer move, and may it change its target?

For const int *read, read may be assigned another valid address, but the integer cannot be changed through read. For int *const fixed, fixed cannot be redirected after initialization, but it may change the modifiable integer it points to. These are restrictions on operations through each declared pointer, not ownership or synchronization guarantees.

Dereferencing either pointer requires a live int object at that address. A read-only pointer to a modifiable int does not prevent changes through another writable pointer.

**Watch for:** const leaves lifetime and synchronization unchanged. A target can cease to exist, and shared access from multiple threads needs its own rules.

**Check:** Which assignment is allowed by const int *read?

1. read = &b;
2. *read = 7;

<details><summary>Answer</summary>

read = &b;. The pointer may change, but this access path does not permit modifying the int.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/pointers/4). Run the starter and confirm 11 20 in Console. Replace read = &b; with *read = 20;, run and read the diagnostic. Restore the starter, then insert fixed = &b; after *fixed = 11; and read that diagnostic. Restore the starter again and run it. Explain the two restrictions.

**Extend the example:** With the starter restored, insert printf("through read=%d\n", *read); after *fixed = 11; and before read = &b;. Predict the new first line, then run. Explain how read can observe a change made through fixed.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/pointers-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=pointers-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 6.5 Swapping values through pointers

Swap two integers without losing an original value. Follow the three assignments, then implement the operation in the chapter practice.

Save *a in an ordinary local int, assign *b into *a, then assign the saved int into *b. The saved value is a copy, so a later write through a cannot change it. This version also works when both pointers designate the same int. Aliasing means that multiple access paths can reach one object; do not assume different parameter names imply different storage.

### main.c

```c
#include <stdio.h>

void swap(int *a, int *b) {
    int saved = *a;
    *a = *b;
    *b = saved;
}

int main(void) {
    int x = 10, y = 42;
    swap(&x, &y);
    int same = 7;
    swap(&same, &same);
    printf("%d %d %d\n", x, y, same);
    return 0;
}
```

**Predict before running:** What do x and y contain after the first write and before the second?

Output:

```text
42 10 7
```

In the first call, saved receives 10. *a = *b; writes 42 to x. *b = saved; writes 10 to y. The second call passes the same address twice. Both parameters designate same, so each write stores the existing 7 in that one integer. Using two names to access the same object is a form of aliasing.

### Follow both calls to swap

- Line 10. Initialize x and y. The two integers are separate objects. (x = 10, y = 42, same = —, saved during this call = —)
- Line 4. Save the value reached by a. In the first call a holds the address of x, so saved gets 10. (x = 10, y = 42, same = —, saved during this call = 10)
- Line 5. Write the value reached by b into x. b holds the address of y. x now contains 42 as well. (x = 42, y = 42, same = —, saved during this call = 10)
- Line 6. Copy the saved value into y. This write completes the exchange between the two objects. (x = 42, y = 10, same = —, saved during this call = 10)
- Line 12. Initialize same to 7. The previous call has returned and its saved object has reached the end of its lifetime. (x = 42, y = 10, same = 7, saved during this call = —)
- Line 4. Save the value reached by a again. Both pointers now hold the address of same. This call creates its own saved object. (x = 42, y = 10, same = 7, saved during this call = 7)
- Line 5. Write 7 through a. The read through b reached the same object. (x = 42, y = 10, same = 7, saved during this call = 7)
- Line 6. Write the saved 7 through b. The same object still contains 7. (x = 42, y = 10, same = 7, saved during this call = 7)
- Line 14. Print all three integers. The two-object call exchanged values. The same-object call preserved 7. (x = 42, y = 10, same = 7, saved during this call = —)

**Watch for:** Overwriting *a before saving it loses the original value. Conversely, changing a rather than *a changes only a pointer copy.

**Check:** In swap, why does saved retain its value after *a = *b?

1. It stores its own int value
2. It is another name for *a

<details><summary>Answer</summary>

It stores its own int value. The initializer copies the integer into a separate local object.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/pointers/5). Set x to 3 and y to 8 in main.c. Keep same at 7. Predict x, y and same after both calls and choose Run code. Explain why the same-object call leaves 7 unchanged, then implement swap in the chapter practice.

**Extend the example:** Change *b = saved; to *b = *a; and add (void)saved; before that line. Predict the duplicated value, then run. Restore *b = saved; to repair the swap.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.

**Optional further reading (internet required):**

- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)

Native source: `native/examples/pointers-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=pointers-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

Practise reading and changing caller-owned integers by implementing swap. Compare a call with two integers to a call that passes the same object twice.

### Pointers & memory

Edit `native/exercises/pointers.c`, then run:

```sh
make exercise EXERCISE=pointers
```

Chapter workspace command: `make chapter CHAPTER=pointers`.

Generated from dist/part2.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/pointers
