# Chapter 12: Searching

Part 3: Learn to reason about algorithms. Teaching baseline: C17.

Find values in arrays and records. Start with a linear scan, then use sorted order to narrow an interval. Build on array bounds, pointer and length parameters, Boolean guards and growth notation. This chapter uses half-open intervals to find insertion positions.

## Outcomes

- Implement linear and binary search with a precise absence result.
- Preserve a half-open interval invariant.
- Distinguish finding one match from finding a duplicate range.

## 12.1 Linear search

A linear search is a good baseline: inspect each initialized element until a match is found or the collection ends.

The variable found starts at n. This sentinel is a value with a special meaning, here no matching index. The loop examines indexes below n and stores the first matching index before it stops. Check found against n before using it as an index. The method accepts unsorted data, uses constant extra space and takes Θ(n) comparisons in its worst case.

### main.c

```c
#include <stdio.h>

int main(void) {
  int a[] = {8, 3, 8};
  const size_t n = sizeof a / sizeof a[0];
  const int key = 8;
  size_t found = n;
  for (size_t i = 0; i < n; ++i)
    if (a[i] == key) {
      found = i;
      break;
    }
  printf("first=%zu\n", found);
  return 0;
}
```

**Predict before running:** Which index will the loop report for key 3? What will it report for a missing key?

Output:

```text
first=0
```

The array holds 8, 3 and 8. The first comparison succeeds and sets found to 0. The loop stops before inspecting the second occurrence. Console reports first=0, the index of the first match.

**Watch for:** Returning a plausible index without a distinct absence value can make an unsuccessful search look successful.

**Check:** Does linear search require sorted input?

1. No
2. Yes

<details><summary>Answer</summary>

No. It checks each candidate directly rather than discarding an ordered interval.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/searching/1). Set key to 99 in main.c. Predict first=, then choose Run code. Explain why the value reports absence. Repeat with key 3 and compare the result with the position of 3.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: binary search (included in the explanation above) — Check the ordering precondition and how the candidate interval shrinks.

**Optional further reading (internet required):**

- [NIST DADS: binary search](https://xlinux.nist.gov/dads/HTML/binarySearch.html)

Native source: `native/examples/searching-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=searching-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 12.2 Binary search and its sorted-input requirement

Binary search uses sorted order to rule out a portion of the remaining positions on each iteration. This version finds the lower bound, the earliest position where a key can be inserted in sorted order.

The array is sorted in nondecreasing order. The half-open interval [lo, hi) holds elements still to classify. Values before lo are smaller than key, and values at or after hi are at least key. If a[mid] is smaller than key, move lo to mid + 1. Otherwise move hi to mid. The answer lies between the boundaries, including the endpoint hi, and can equal n. Each step reduces the interval roughly by half. To test membership, check the resulting index against n before reading the element.

### main.c

```c
#include <stdio.h>

size_t lower(const int *a, size_t n, int key) {
  size_t lo = 0, hi = n;
  while (lo < hi) {
    size_t mid = lo + (hi - lo) / 2;
    if (a[mid] < key)
      lo = mid + 1;
    else
      hi = mid;
  }
  return lo;
}

int main(void) {
  int a[] = {2, 4, 6, 8, 10};
  const size_t n = sizeof a / sizeof a[0];
  const int key = 8;
  size_t i = lower(a, n, key);
  printf("position=%zu found=%d\n", i, i < n && a[i] == key);
  return 0;
}
```

**Predict before running:** Where would key 9 go, and will the equality check report a match?

Output:

```text
position=3 found=1
```

For key 8, the loop probes indexes 2, 4 and 3. It finishes with lo and hi both 3. The expression i < n succeeds, and a[3] is 8, so found is 1. When the answer is n, the first comparison makes the right operand of && unnecessary.

### Follow the lower-bound interval

- Line 4. Start with boundaries 0 and 5. This includes all five unclassified elements. (lo = 0, hi = 5, Probe index = —, Element = —)
- Line 6. Probe index 2 and read 6. 6 is smaller than the key. (lo = 0, hi = 5, Probe index = 2, Element = 6)
- Line 8. Move lo to 3. Every position through index 2 contains a value smaller than 8. (lo = 3, hi = 5, Probe index = 2, Element = 6)
- Line 6. Probe index 4 and read 10. 10 is at least the key, so the first such position can be here or earlier. (lo = 3, hi = 5, Probe index = 4, Element = 10)
- Line 10. Move hi to 4. Index 4 is classified and remains a possible answer boundary. (lo = 3, hi = 4, Probe index = 4, Element = 10)
- Line 6. Probe index 3 and read 8. Equality also qualifies for lower bound. (lo = 3, hi = 4, Probe index = 3, Element = 8)
- Line 10. Move hi to 3. The two boundaries now meet at the first position whose value is at least 8. (lo = 3, hi = 3, Probe index = 3, Element = 8)
- Line 12. Return the boundary. lo is the insertion position. (lo = 3, hi = 3, Probe index = —, Element = —)
- Line 20. Print the position and match check. The position is in bounds and has the requested value. (lo = 3, hi = 3, Probe index = —, Element = —)

**Watch for:** Applying the same code to an unsorted array removes the argument that discarded values cannot match.

**Check:** Why can binary search discard a half?

1. The target is an integer
2. The array is sorted under the same ordering

<details><summary>Answer</summary>

The array is sorted under the same ordering. Sorted order lets the comparison rule out a portion of the remaining range while preserving the possible boundary.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/searching/2). Set key to 9 in main.c. Predict position= and found=, choose Run code and explain where 9 could be inserted. Repeat with key 11 and explain how the membership test handles the endpoint.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: binary search (included in the explanation above) — Check the ordering precondition and how the candidate interval shrinks.

**Optional further reading (internet required):**

- [NIST DADS: binary search](https://xlinux.nist.gov/dads/HTML/binarySearch.html)

**Use the documentation (optional):** Which input property does binary search require, and what must remain true of the candidate interval?

<details><summary>Compare your answer</summary>

The searched sequence must be ordered consistently with the comparison. The candidate interval must contain any remaining possible match, and every unsuccessful step must shrink it.

</details>

Native source: `native/examples/searching-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=searching-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 12.3 Inclusive versus half-open search intervals

Choose what each interval endpoint means. The half-open convention includes lo and excludes hi. An inclusive exact-match search includes both endpoints while its interval has candidates.

When lo equals hi in a half-open search, every element has been classified. When lo < hi, lo + (hi - lo) / 2 picks an element inside the interval. Move lo past mid when its value is too small. Otherwise move hi to mid, preserving that position as a possible answer boundary. For an empty prefix, n is zero and the loop makes no reads, even if the pointer is NULL.

### main.c

```c
#include <stdio.h>

size_t lower(const int *a, size_t n, int key) {
  size_t lo = 0, hi = n;
  while (lo < hi) {
    size_t mid = lo + (hi - lo) / 2;
    if (a[mid] < key)
      lo = mid + 1;
    else
      hi = mid;
  }
  return lo;
}

int main(void) {
  printf("empty=%zu\n", lower(NULL, 0, 7));
  int a[] = {7};
  const size_t n = sizeof a / sizeof a[0];
  const int key = 8;
  size_t position = lower(a, n, key);
  printf("before=%zu after=%zu\n", lower(a, n, 6), position);
  return 0;
}
```

**Predict before running:** What will the same position of 1 mean after adding a second element with value 9?

Output:

```text
empty=0
before=0 after=1
```

The empty call returns 0 without reading anything. For the array containing 7, key 6 returns position 0 and key 8 returns position 1. Position 1 is the endpoint. It describes an insertion after 7.

**Two interval conventions used in this chapter**

| Search | Positions to inspect | Empty interval |
| --- | --- | --- |
| Lower bound | From lo through hi − 1 | lo equals hi |
| Exact search practice | From lo through hi | lo exceeds hi |

**Watch for:** Mixing hi=n with an inclusive lo≤hi condition can read one past the array.

**Check:** What represents an empty half-open interval?

1. lo == hi
2. lo == hi + 1

<details><summary>Answer</summary>

lo == hi. The number of candidate positions is hi−lo.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/searching/3). Change the initializer to {7, 9}. After the final printf, add if (position < n) printf("at=%d\n", a[position]); else puts("at=end");. Predict both positions and the status of position for key 8, then choose Run code.

**Extend the example:** Keep the two values and the added status line. Change key to 10. Predict the endpoint and run again. Explain why the guard keeps this endpoint out of the array access.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: binary search (included in the explanation above) — Check the ordering precondition and how the candidate interval shrinks.

**Optional further reading (internet required):**

- [NIST DADS: binary search](https://xlinux.nist.gov/dads/HTML/binarySearch.html)

Native source: `native/examples/searching-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=searching-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 12.4 Lower bounds, upper bounds, and duplicate values

Finding any matching element does not locate every duplicate. Use two boundary searches to describe the full matching range.

lower finds the first value at least key. upper finds the first value greater than key. If no such value exists the helper returns n. For lower, equality moves hi to mid. For upper, equality moves lo past mid. The matching indexes occupy [lower, upper), so subtract the two boundaries to count matches.

### main.c

```c
#include <stdio.h>

size_t lower(const int *a, size_t n, int key) {
  size_t lo = 0, hi = n;
  while (lo < hi) {
    size_t mid = lo + (hi - lo) / 2;
    if (a[mid] < key)
      lo = mid + 1;
    else
      hi = mid;
  }
  return lo;
}
size_t upper(const int *a, size_t n, int key) {
  size_t lo = 0, hi = n;
  while (lo < hi) {
    size_t mid = lo + (hi - lo) / 2;
    if (a[mid] <= key)
      lo = mid + 1;
    else
      hi = mid;
  }
  return lo;
}

int main(void) {
  int a[] = {1, 3, 3, 3, 8};
  const size_t n = sizeof a / sizeof a[0];
  const int key = 3;
  size_t lo = lower(a, n, key), hi = upper(a, n, key);
  printf("range=[%zu,%zu) count=%zu\n", lo, hi, hi - lo);
  return 0;
}
```

**Predict before running:** Where do the two boundaries meet for missing key 4?

Output:

```text
range=[1,4) count=3
```

For key 3, lower returns 1 and upper returns 4. The matches occupy indexes 1, 2 and 3. The end boundary excludes index 4, which contains 8.

**The array positions and duplicate range for key 3**

| Index | Value | Matching range |
| --- | --- | --- |
| 0 | 1 | Before |
| 1 | 3 | Start |
| 2 | 3 | Inside |
| 3 | 3 | Inside |
| 4 | 8 | End boundary |

**Watch for:** An exact-match binary search can stop at any matching occurrence. Keep searching toward the appropriate boundary when you need the full duplicate range.

**Check:** If lower and upper give the matching range [lo,hi) for one key, how many elements match?

1. hi - lo + 1
2. hi - lo

<details><summary>Answer</summary>

hi - lo. The endpoint hi is excluded.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/searching/4). Set key to 4 and predict the two boundaries and count. Run and explain the empty matching range. Repeat for keys 1, 8 and 9. Record the interval and count each time.

**Extend the example:** Restore key 3 and use {3, 3, 3, 3, 3} as the initializer. Predict the full duplicate range and run. Then replace the initializer of n with 0. The backing array still exists, and both helpers search the empty prefix.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: binary search (included in the explanation above) — Check the ordering precondition and how the candidate interval shrinks.

**Optional further reading (internet required):**

- [NIST DADS: binary search](https://xlinux.nist.gov/dads/HTML/binarySearch.html)

Native source: `native/examples/searching-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=searching-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 12.5 Searching a sorted record collection

Search records by a field, such as ID. This example finds an insertion position in a sorted collection, then checks whether that position actually holds the requested ID.

find_id searches rows arranged by nondecreasing ID. It returns the first index whose ID is at least the key, or n at the end. Check the index and the ID before reading the located row. Keep the IDs sorted when adding or moving records. Every name in this example points to a string literal that lives for the whole program.

### main.c

```c
#include <stdio.h>

typedef struct {
  int id;
  const char *name;
} Row;
size_t find_id(const Row *rows, size_t n, int id) {
  size_t lo = 0, hi = n;
  while (lo < hi) {
    size_t mid = lo + (hi - lo) / 2;
    if (rows[mid].id < id)
      lo = mid + 1;
    else
      hi = mid;
  }
  return lo;
}

int main(void) {
  Row rows[] = {{2, "Ada"}, {5, "Grace"}, {9, "Linus"}};
  const size_t n = sizeof rows / sizeof rows[0];
  const int key = 5;
  size_t i = find_id(rows, n, key);
  if (i < n && rows[i].id == key)
    printf("%d %s\n", rows[i].id, rows[i].name);
  else
    puts("not found");
  return 0;
}
```

**Predict before running:** Which row is printed for key 9? What does the same program report for key 8?

Output:

```text
5 Grace
```

The input IDs are 2, 5 and 9. Key 5 reaches index 1 and matches its ID, so the program prints 5 Grace. Other keys can reach a valid insertion position and still be missing.

**Watch for:** Searching by one field in a table ordered by another field does not satisfy binary search’s precondition.

**Check:** Which row order does the ID-based binary search in find_id require?

1. Ascending ID order
2. Alphabetical name order

<details><summary>Answer</summary>

Ascending ID order. Every comparison is against rows[mid].id.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/searching/5). Set key to 9 in main.c. Predict the row and choose Run code. Repeat with key 8. Explain why a valid insertion position can produce the missing message.

**Extend the example:** Compare keys 1, 2 and 10 for the same array, then set n to 0 and search for 5. Predict whether each query prints a row. The bounds check must make the empty and past-end cases usable.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: binary search (included in the explanation above) — Check the ordering precondition and how the candidate interval shrinks.

**Optional further reading (internet required):**

- [NIST DADS: binary search](https://xlinux.nist.gov/dads/HTML/binarySearch.html)

Native source: `native/examples/searching-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=searching-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

The graded exact-match search keeps an inclusive interval and reports -1 for a miss. The later workshop uses a half-open search to insert a row at a checked position.

### Binary search

Edit `native/exercises/search.c`, then run:

```sh
make exercise EXERCISE=search
```

## Build it yourself

Insert one row at a lower-bound position and preserve sorted IDs.

1. In the workshop editor, give rows four slots with Row rows[4] = {{2, "Ada"}, {5, "Grace"}, {9, "Linus"}};. Set the number of initialized rows to three and keep it in a mutable variable.
2. Use find_id to locate the position for {7, "Sam"}. Check for a duplicate and spare capacity. Shift the initialized suffix one position right, starting with its last row, then store the new row and increase the count.
3. Print the initialized IDs in order. Try a duplicate ID and an insertion with all four slots filled. Check that a rejected insertion leaves the IDs and count unchanged.

### Check your work

- Inserting ID 7 into the original three rows should produce 2 5 7 9.
- Use a fresh three-row array to check a duplicate 5. The expected IDs stay 2 5 9. After the successful insert, a request for ID 10 must leave 2 5 7 9.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=searching-5
```

Chapter workspace command: `make chapter CHAPTER=searching`.

Generated from dist/part3.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/searching
