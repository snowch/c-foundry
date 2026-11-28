# Chapter 11: Correctness and Big O

Part 3: Learn to reason about algorithms. Teaching baseline: C17.

An algorithm is a method for solving a problem. A C program implements that method. Count the work on specific inputs, explain why the result is correct, then describe how work and storage grow. This chapter builds on arrays, loops, functions, size_t and integer division.

## Outcomes

- Define input size and the operation being counted.
- State a growth bound with its case and assumptions.
- State a loop invariant, use it to prove the result, and give a decreasing measure to justify termination.

## 11.1 Input size and counting work

Choose what makes the input larger and what operation to count. Here size is the number of elements in the search range. The unit of work is one comparison of an element with the target.

scan receives a live array of at least n elements. It checks no element if n is zero. For each inspected element the function increments comparisons and tests that element against target. A match stops the loop. An absent target makes the loop visit all n elements. The function returns the count of comparisons.

### main.c

```c
#include <stdio.h>

size_t scan(const int *a, size_t n, int target) {
  size_t comparisons = 0;
  for (size_t i = 0; i < n; ++i) {
    ++comparisons;
    if (a[i] == target)
      break;
  }
  return comparisons;
}

int main(void) {
  int a[] = {2, 4, 6, 8};
  printf("comparisons=%zu\n", scan(a, 4, 7));
  return 0;
}
```

**Predict before running:** How many comparisons will scan make with eight elements when the target is absent and when it is first?

Output:

```text
comparisons=4
```

The array holds 2, 4, 6 and 8, and the target is 7. The loop makes four comparisons and never finds a match. It stops when i reaches 4, before reading that index.

### Follow the counted comparisons

- Line 7. Compare a[0] with 7. The first available element is 2. The comparison fails. (Index = 0, Array element = 2, Comparisons = 1)
- Line 7. Compare a[1] with 7. The loop advances to the next available element. (Index = 1, Array element = 4, Comparisons = 2)
- Line 7. Compare a[2] with 7. The third value is 6 and also differs. (Index = 2, Array element = 6, Comparisons = 3)
- Line 7. Compare a[3] with 7. The last value is 8. All four tests have failed. (Index = 3, Array element = 8, Comparisons = 4)
- Line 5. Stop when i reaches 4. The condition prevents a read at index 4. (Index = 4, Array element = —, Comparisons = 4)
- Line 15. Print the number of comparisons. scan returns the count after visiting the allowed prefix. (Index = —, Array element = —, Comparisons = 4)

**Watch for:** State which operation the count includes. This counter increments for element-to-target comparisons. Loop tests, updates and the runner’s elapsed time measure other work.

**Check:** In the original call scan(a, 4, 7), what does the size argument 4 count?

1. The number of initialized elements supplied to scan
2. The number of bytes occupied by the array

<details><summary>Answer</summary>

The number of initialized elements supplied to scan. The loop uses n as an element bound. Here the call supplies the four initialized elements.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/big-o/1). Replace a with {2, 4, 6, 8, 10, 12, 14, 16}, then change scan(a, 4, 7) to scan(a, 8, 7). Predict comparisons= and run. Change the target to 2, predict again, and explain why the same size can give a different count.

**Extend the example:** Keep the array and set the length argument to 0. Predict comparisons=, then run. Explain why no element access is needed.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: Big O (included in the explanation above) — Read an asymptotic bound as a growth claim, not an exact operation count.

**Optional further reading (internet required):**

- [NIST DADS: Big O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)

Native source: `native/examples/big-o-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=big-o-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 11.2 O, Θ, and Ω notation

A growth bound describes what happens for large inputs. Big O is an upper bound. Ω, or Omega, is a lower bound. Θ, or Theta, is a tight bound that combines both.

For every integer n ≥ 1, 3n ≤ 3n + 2 ≤ 5n. The work function 3n + 2 therefore grows as Θ(n). In general, O(g(n)) requires f(n) ≤ Cg(n) for some positive constant C above a threshold. Ω reverses the inequality with its own constant. Θ requires both. Choose the particular work function and case before giving a bound.

### main.c

```c
#include <stdio.h>

int main(void) {
  for (size_t n = 1; n <= 4; n *= 2)
    printf("n=%zu count=%zu upper=%zu\n", n, 3 * n + 2, 5 * n);
  return 0;
}
```

**Predict before running:** What count and upper bound will the program compute for n=8?

Output:

```text
n=1 count=5 upper=5
n=2 count=8 upper=10
n=4 count=14 upper=20
```

The program computes the formula and its upper bound at 1, 2 and 4. Those rows illustrate the inequality. The bound follows generally because 2 ≤ 2n when n ≥ 1. O(n²) is another valid upper bound on this function, with a larger order of growth.

**Calculated bounds on 3n + 2**

| n | Lower 3n | Count | Upper 5n |
| --- | --- | --- | --- |
| 1 | 3 | 5 | 5 |
| 2 | 6 | 8 | 10 |
| 4 | 12 | 14 | 20 |

**Watch for:** O(n) does not mean exactly n operations or a fixed number of milliseconds.

**Check:** Which is the tight growth class of 3n+2?

1. Θ(n²)
2. Θ(n)

<details><summary>Answer</summary>

Θ(n). Both a constant-times-n upper and lower bound exist.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/big-o/2). Change n <= 4 to n <= 8 in main.c. Predict count= and upper= at n=8, then run. Compare the last row and explain why 3n + 2 fits below 5n at each integer n ≥ 1.

**Extend the example:** Add lower=%zu to the printf format after count=%zu and insert 3 * n before the 5 * n argument. Predict the lower field at n=8 and run. Give a separate upper constant for 4n + 3 when n ≥ 1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: Big O (included in the explanation above) — Read an asymptotic bound as a growth claim, not an exact operation count.

**Optional further reading (internet required):**

- [NIST DADS: Big O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)

**Use the documentation (optional):** Does an O(n) bound mean the program performs exactly n operations for every input?

<details><summary>Compare your answer</summary>

No. It gives an asymptotic upper bound up to constants beyond a threshold. State the input size, operation being counted, and the case or assumptions.

</details>

Native source: `native/examples/big-o-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=big-o-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 11.3 Constant, logarithmic, linear, linearithmic, and quadratic growth

Compare how five work functions change as the input doubles. A problem that halves at each step can have a logarithmic count. Visiting every ordered pair of elements gives a quadratic count.

For positive powers of two, integer halving to one takes exactly log₂(n) steps. The program counts those steps and calculates 1, n, n log₂(n) and n². The expression n log₂(n) gives linearithmic growth. Merge sort is an example because it does linear work per splitting level. These values are calculated work models.

### main.c

```c
#include <stdio.h>

int main(void) {
  for (size_t n = 4; n <= 8; n *= 2) {
    size_t levels = 0;
    for (size_t m = n; m > 1; m /= 2)
      ++levels;
    printf("n=%zu constant=1 log=%zu linear=%zu nlog=%zu square=%zu\n", n,
           levels, n, n * levels, n * n);
  }
  return 0;
}
```

**Predict before running:** How will each formula change when n doubles from 8 to 16?

Output:

```text
n=4 constant=1 log=2 linear=4 nlog=8 square=16
n=8 constant=1 log=3 linear=8 nlog=24 square=64
```

As n goes from 4 to 8, constant stays at 1 and log goes from 2 to 3. Linear doubles, nlog goes from 8 to 24, and square quadruples. The factor for nlog changes with the starting value.

**Calculated work as the input doubles**

| Work | n = 4 | n = 8 |
| --- | --- | --- |
| 1 | 1 | 1 |
| log₂(n) | 2 | 3 |
| n | 4 | 8 |
| n log₂(n) | 8 | 24 |
| n² | 16 | 64 |

**Watch for:** For other positive integers, repeated integer halving to one counts the whole steps, or the floor of log₂(n). Keep this example’s loop bounds small so each computed product fits.

**Check:** What happens to n² when n doubles?

1. It becomes four times as large
2. It becomes twice as large

<details><summary>Answer</summary>

It becomes four times as large. (2n)² equals 4n².

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/big-o/3). Change n <= 8 to n <= 16. Predict the five fields at n=16 and choose Run code. Identify which count stays constant, grows by one, doubles or quadruples. Calculate the change for nlog separately.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: Big O (included in the explanation above) — Read an asymptotic bound as a growth claim, not an exact operation count.

**Optional further reading (internet required):**

- [NIST DADS: Big O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)

Native source: `native/examples/big-o-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=big-o-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 11.4 Best, average, and worst cases

The same algorithm can do different amounts of work for different inputs of the same size. Name the case before quoting a bound.

With n distinct elements, a successful linear search takes as many comparisons as the first matching position counted from one. An absent key takes n comparisons. The best successful case takes one and the worst case takes n. If each present position is equally likely and every query succeeds, the average is (1 + 2 + … + n) / n = (n + 1) / 2.

### main.c

```c
#include <stdio.h>

size_t scan(const int *a, size_t n, int target) {
  size_t comparisons = 0;
  for (size_t i = 0; i < n; ++i) {
    ++comparisons;
    if (a[i] == target)
      break;
  }
  return comparisons;
}

int main(void) {
  int a[] = {2, 4, 6, 8};
  printf("first=%zu last=%zu absent=%zu\n", scan(a, 4, 2), scan(a, 4, 8),
         scan(a, 4, 7));
  return 0;
}
```

**Predict before running:** How many comparisons will targets 4 and 6 take in the same array?

Output:

```text
first=1 last=4 absent=4
```

The starter searches for 2, 8 and 7 in the same array. The first target takes one comparison. Both the last and absent targets take four. Under the uniform successful-query assumption the average grows linearly with n.

**Watch for:** State the query distribution you used for an average-case claim. A workload concentrated on the first value gives a smaller mean. Counted work and elapsed time answer different questions.

**Check:** Does average-case analysis require an input distribution?

1. No
2. Yes

<details><summary>Answer</summary>

Yes. An expectation is defined relative to probabilities over inputs.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/big-o/4). Run the unchanged starter and record first= and last=. Change scan(a, 4, 2) to scan(a, 4, 4) and rename first= to target4=. Predict and run. Repeat for target 6 and rename the field target6=. Calculate the mean of the four successful-position counts.

**Extend the example:** Imagine 70 of 100 queries target the first element and 10 target each of the other three. Multiply each count by its frequency and divide the total by 100. Compare this mean with the evenly distributed case.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: Big O (included in the explanation above) — Read an asymptotic bound as a growth claim, not an exact operation count.

**Optional further reading (internet required):**

- [NIST DADS: Big O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)

Native source: `native/examples/big-o-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=big-o-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 11.5 Time, auxiliary space, and amortized analysis

Time complexity describes how work grows. Auxiliary space measures extra workspace beyond the input under a stated convention. Amortized analysis bounds the work of a sequence, including its expensive operations.

When length equals capacity before an append, grow to capacity 1 or double the existing capacity. The model charges one copy for every existing element at that growth. The copy counts form a geometric sum smaller than 2N over N positive appends. Including a write for each new element gives O(N) total work and O(1) amortized work per append. One growth can still copy every current element. The capacity measures the data structure’s storage. A real allocator can resize in place or move the allocation.

### main.c

```c
#include <stdio.h>

int main(void) {
  const size_t appends = 8;
  size_t cap = 0, moves = 0;
  for (size_t length = 0; length < appends; ++length) {
    if (length == cap) {
      moves += length;
      cap = cap ? cap * 2 : 1;
    }
  }
  printf("appends=%zu copied=%zu capacity=%zu\n", appends, moves, cap);
  return 0;
}
```

**Predict before running:** When will the ninth append need to grow, and what total copy count will it report?

Output:

```text
appends=8 copied=7 capacity=8
```

The first append grows from zero to one and copies zero elements. The second, third and fifth append account for 1, 2 and 4 copies. After eight appends the model reports seven copies and capacity 8. The program updates counts to model these costs.

**The modeled growth events in eight appends**

| Append | Capacity before → after | Copies | Total copies |
| --- | --- | --- | --- |
| 1 | 0 → 1 | 0 | 0 |
| 2 | 1 → 2 | 1 | 1 |
| 3 | 2 → 4 | 2 | 3 |
| 5 | 4 → 8 | 4 | 7 |

**Watch for:** Amortized O(1) is neither worst-case O(1) for each append nor an average over random inputs.

**Check:** Can one append still cost Θ(n)?

1. Yes, when it grows the buffer
2. No, amortized means every call is constant

<details><summary>Answer</summary>

Yes, when it grows the buffer. The total sequence bound permits occasional expensive operations.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/big-o/5). Change appends from 8 to 9 in main.c. Predict copied= and capacity= before choosing Run code. Identify the append that triggers the extra growth. Change appends to 0 and compare.

**Extend the example:** Restore appends to 8. Replace cap = cap ? cap * 2 : 1; with cap += 1;. Predict the copy count and run. Compare this fixed increment with doubling.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: Big O (included in the explanation above) — Read an asymptotic bound as a growth claim, not an exact operation count.

**Optional further reading (internet required):**

- [NIST DADS: Big O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)

Native source: `native/examples/big-o-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=big-o-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 11.6 Loop invariants and correctness arguments

A loop invariant is a statement that holds at a chosen point on each trip through a loop. Show that it holds initially and stays true after an iteration. Then use it at the stopping point to explain the result.

Just before the loop test at index i, sum equals the sum of the prefix [0, i), and 0 ≤ i ≤ n. The prefix is empty at i = 0 and sum starts at zero. When i < n, adding a[i] and increasing i extends the prefix by one. The nonnegative measure n − i decreases each iteration, so the loop stops. When i = n, the prefix contains the whole input. This assumes a live array and representable running totals.

### main.c

```c
#include <stdio.h>

int main(void) {
  int a[] = {3, 1, 4}, sum = 0;
  size_t n = sizeof a / sizeof a[0];
  for (size_t i = 0; i < n; ++i) {
    printf("before i=%zu sum=%d\n", i, sum);
    sum += a[i];
  }
  printf("total=%d\n", sum);
  return 0;
}
```

**Predict before running:** Which before line changes first if the middle element becomes 7?

Output:

```text
before i=0 sum=0
before i=1 sum=3
before i=2 sum=4
total=8
```

The first before line reports sum 0. The second reports 3. The third reports 4. After adding the final element, total is 8. The printed lines illustrate the invariant on this run.

### Track the sum before each update

- Line 7. Print the state before adding a[0]. The earlier prefix is empty. (Index = 0, Earlier elements in the sum = —, Sum = 0)
- Line 8. Add a[0]. The prefix will contain 3 at the next loop test. (Index = 0, Earlier elements in the sum = 3, Sum = 3)
- Line 7. Print the state before adding a[1]. Only the first element has contributed. (Index = 1, Earlier elements in the sum = 3, Sum = 3)
- Line 8. Add a[1]. The accumulated value is now 3 + 1. (Index = 1, Earlier elements in the sum = 3, 1, Sum = 4)
- Line 7. Print the state before adding a[2]. The sum covers the first two elements. (Index = 2, Earlier elements in the sum = 3, 1, Sum = 4)
- Line 8. Add a[2]. All three elements have now contributed. (Index = 2, Earlier elements in the sum = 3, 1, 4, Sum = 8)
- Line 10. Print the final total. At termination the prefix includes every element. (Index = —, Earlier elements in the sum = 3, 1, 4, Sum = 8)

**Watch for:** A statement that holds only after the loop is a postcondition, not enough to explain preservation.

**Check:** In the summing loop, what does sum represent just before iteration i adds a[i]?

1. The sum of every element in the array
2. The sum of a[0] through a[i - 1]

<details><summary>Answer</summary>

The sum of a[0] through a[i - 1]. At the condition test, sum covers exactly the earlier prefix. The next element a[i] enters that prefix after the update.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/big-o/6). Change the middle element of a from 1 to 7. Predict each before i= line and total=. Run and identify the first changed row. Explain which prefix it represents.

**Extend the example:** Restore the array and set sum = 1 in its declaration. Predict the first before line and find where the invariant fails. Restore sum = 0, replace n’s initializer with 0, and predict the total for an empty prefix.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: Big O (included in the explanation above) — Read an asymptotic bound as a growth claim, not an exact operation count.

**Optional further reading (internet required):**

- [NIST DADS: Big O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)

Native source: `native/examples/big-o-6.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=big-o-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 11.7 Predict growth before measuring it

State a prediction that a run could show is wrong. Keep the target case and operation count fixed while changing the input length.

For an absent key this scan compares every element once. Predict the counts for two lengths and compare them with the counter. A timing experiment would use a larger repeated workload and measure only the intended region after checking correctness. Record the input and conditions with each observation.

### main.c

```c
#include <stdio.h>

size_t scan(const int *a, size_t n, int target) {
  size_t comparisons = 0;
  for (size_t i = 0; i < n; ++i) {
    ++comparisons;
    if (a[i] == target)
      break;
  }
  return comparisons;
}

int main(void) {
  int a[] = {1, 2, 3, 4, 5, 6, 7, 8};
  size_t small = scan(a, 4, 99), large = scan(a, 8, 99);
  printf("small=%zu large=%zu ratio=%zu\n", small, large, large / small);
  return 0;
}
```

**Predict before running:** What three fields do you expect when the two lengths change to 2 and 4?

Output:

```text
small=4 large=8 ratio=2
```

scan returns a count. The program compares 4 and 8 for the absent key. Its ratio divides two size_t integers, which gives exactly two for these chosen counts. Another pair of lengths can give an integer quotient that drops a fraction.

### Doubling the input changes the amount of work

This search trace illustrates linear growth versus logarithmic growth.

Search a sorted array for its last element. At eight elements, linear search takes eight comparisons and this binary search takes four. At sixteen elements, linear search takes sixteen and binary search takes five. These are counts for this specified trace, not definitions of Big O or measured execution times.

The explorer uses an inclusive-bound binary search and probes for the last element. The C starter on this page counts an absent-key linear search.

**Watch for:** Benchmarking a different target distribution changes the question being answered.

**Check:** Which should come before timing?

1. Correctness checks and a stated workload
2. Choosing the fastest-looking result

<details><summary>Answer</summary>

Correctness checks and a stated workload. A fast incorrect program is not an implementation of the required algorithm.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/big-o/7). Change the two scan lengths from 4 and 8 to 2 and 4 and keep the key 99. Record your prediction, then choose Run code and compare small=, large= and ratio=. Open Compare counted search operations from the chapter overview. Identify the target used there before comparing its counts with this experiment.

**Extend the example:** Use lengths 3 and 8. Predict both counts and the printed integer ratio. Explain how the printed ratio differs from the mathematical quotient.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: Big O (included in the explanation above) — Read an asymptotic bound as a growth claim, not an exact operation count.

**Optional further reading (internet required):**

- [NIST DADS: Big O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)

Native source: `native/examples/big-o-7.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=big-o-7 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Compare counted search operations and explain what changes when the input doubles.

1. In the editor, keep key 99 and use prefixes of length 2 and 4. Write down both predicted counts and the ratio before choosing Run code.
2. Open Compare counted search operations from the chapter overview. Predict linear and binary probe counts at 8 and 16 sorted elements for the last-element target. Move the slider and compare with the displayed counts.

### Check your work

- Check both absent-key counts and explain the ratio using the loop.
- Name the target case in the explorer. Compare the display with the predictions for that case, then state why the observed counts alone cannot establish a growth bound.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=big-o-7
```

Chapter workspace command: `make chapter CHAPTER=big-o`.

Generated from dist/part3.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/big-o
