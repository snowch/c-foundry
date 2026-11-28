# Chapter 13: Sorting

Part 3: Learn to reason about algorithms. Teaching baseline: C17.

Rearrange values into order and preserve every occurrence. Count selected operations, track extra storage and compare the order of equal keys. This chapter uses arrays, loop invariants, growth bounds and the comparison callback from Chapter 9.

## Outcomes

- Maintain sorted regions without losing values.
- Compare quadratic worst-case work with merge sort’s Θ(n log n) work and quicksort’s dependence on partition balance.
- Use callbacks and auxiliary storage safely.

## 13.1 Selection sort and insertion sort

Selection sort searches the unsorted suffix for its smallest value. Insertion sort places the next value into the sorted prefix. Both extend a sorted region.

Before selection iteration i, the prefix contains the i smallest values in order. Find the smallest remaining value and swap it into position i. Before insertion iteration i, the prefix contains the original first i values in order. Save a[i] as x, shift the larger prefix values right, then insert x. Using a strict comparison preserves the order of equal values in this insertion method. Both algorithms have quadratic worst-case work and use constant extra space here.

### main.c

```c
#include <stdio.h>

void show(const int *a, size_t n) {
  for (size_t i = 0; i < n; ++i)
    printf("%s%d", i ? " " : "", a[i]);
  puts("");
}
size_t insertion(int *a, size_t n) {
  size_t moves = 0;
  for (size_t i = 1; i < n; ++i) {
    int x = a[i];
    size_t j = i;
    while (j && a[j - 1] > x) {
      a[j] = a[j - 1];
      --j;
      ++moves;
    }
    a[j] = x;
  }
  return moves;
}
typedef struct { size_t comparisons, swaps; } Work;

Work selection(int *a, size_t n) {
  Work work = {0, 0};
  for (size_t i = 0; i < n; ++i) {
    size_t least = i;
    for (size_t j = i + 1; j < n; ++j) {
      ++work.comparisons;
      if (a[j] < a[least]) least = j;
    }
    if (least != i) {
      int t = a[i];
      a[i] = a[least];
      a[least] = t;
      ++work.swaps;
    }
  }
  return work;
}

int main(void) {
  int a[] = {4, 1, 3, 2}, b[] = {4, 1, 3, 2};
  Work selection_work = selection(a, 4);
  size_t shifts = insertion(b, 4);
  show(a, 4);
  show(b, 4);
  printf("comparisons=%zu swaps=%zu shifts=%zu\n", selection_work.comparisons, selection_work.swaps, shifts);
  return 0;
}
```

**Predict before running:** Which counters will change when both algorithms receive an already sorted array?

Output:

```text
1 2 3 4
1 2 3 4
comparisons=6 swaps=2 shifts=4
```

Both arrays begin with 4, 1, 3 and 2. Selection locates 1 and swaps it into index 0. Insertion saves 1, shifts 4 and fills the gap. Both arrays finish with 1, 2, 3 and 4. The counters report selection’s key comparisons and swaps between distinct indexes, and insertion’s rightward shifts.

### Selection and insertion on the same values

- Line 27. Start the minimum search at index 0. The selected prefix is empty. (Method = Selection, Array = 4, 1, 3, 2, Cursor or saved key = least=0)
- Line 30. Find the smaller value 1 at index 1. Later values in this suffix are larger. (Method = Selection, Array = 4, 1, 3, 2, Cursor or saved key = least=1)
- Line 34. Copy the minimum to index 0. The old 4 is held in t. (Method = Selection, Array = 1, 1, 3, 2, Cursor or saved key = t=4)
- Line 35. Put the old first value into index 1. The swap restores every occurrence. (Method = Selection, Array = 1, 4, 3, 2, Cursor or saved key = prefix: 1)
- Line 11. Now consider insertion on its own original copy. Save 1. The original first value is the sorted prefix. (Method = Insertion, Array = 4, 1, 3, 2, Cursor or saved key = x=1)
- Line 14. Shift 4 right. The saved key is still separate. (Method = Insertion, Array = 4, 4, 3, 2, Cursor or saved key = x=1)
- Line 18. Fill the gap with 1. The two-element prefix is sorted. (Method = Insertion, Array = 1, 4, 3, 2, Cursor or saved key = prefix: 1, 4)

**Watch for:** Shifting without saving the insertion value first destroys information. Saving x makes the gap conceptual: the array still has storage at every index.

**Check:** Which region is sorted before insertion iteration i?

1. a[0..i)
2. a[i..n)

<details><summary>Answer</summary>

a[0..i). The next value at i has not yet been inserted.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/sorting/1). Set both initializers to {1, 2, 3, 4}. Predict the two sorted rows and the three counters, then run. Repeat with {4, 3, 2, 1} for both. Explain why each comparison count uses the same input size.

**Extend the example:** Use {2, 1, 2, 1} for both arrays. Predict the number of occurrences of each key after sorting. Compare the complete rows with the original values.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: sorting (included in the explanation above) — Compare ordering, stability, and algorithm families with the course models.

**Optional further reading (internet required):**

- [NIST DADS: sorting](https://xlinux.nist.gov/dads/HTML/sort.html)

Native source: `native/examples/sorting-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=sorting-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 13.2 Merge sort

Start by merging two already sorted runs into one sorted sequence. The complete code also shows how merge sort uses the same operation after sorting smaller halves.

In merge_runs, i and j mark the unread positions in the two sorted runs, and k marks the next scratch slot. Copy the smaller value while both runs have elements. Take the left value first on equality. Copy the remainder when one run is empty. The scratch array contains all consumed values in order. merge_sort first handles two smaller halves, then merges and copies back. The recursion chapter explains why these smaller calls terminate.

### Merge consumes the smaller next value

Illustrative merge: combine sorted inputs [2, 7] and [3, 9].

The left input is 2, 7 and the right input is 3, 9. Compare their current first unconsumed values. Take 2, then 3, then 7, then the remaining 9. The output prefix stays sorted. On equality, choosing the left input first preserves relative order in a stable merge.

### main.c

```c
#include <stdio.h>

void show(const int *a, size_t n) {
  for (size_t i = 0; i < n; ++i)
    printf("%s%d", i ? " " : "", a[i]);
  puts("");
}
void merge_runs(const int *a, size_t m, size_t n, int *tmp) {
  size_t i = 0, j = m, k = 0;
  while (i < m && j < n)
    tmp[k++] = a[i] <= a[j] ? a[i++] : a[j++];
  while (i < m)
    tmp[k++] = a[i++];
  while (j < n)
    tmp[k++] = a[j++];
}

void merge_sort(int *a, int *tmp, size_t n) {
  if (n < 2)
    return;
  size_t m = n / 2;
  merge_sort(a, tmp, m);
  merge_sort(a + m, tmp + m, n - m);
  merge_runs(a, m, n, tmp);
  for (size_t k = 0; k < n; ++k)
    a[k] = tmp[k];
}

int main(void) {
  int a[] = {5, 1, 4, 1, 3}, tmp[5];
  merge_sort(a, tmp, 5);
  show(a, 5);
  return 0;
}
```

**Predict before running:** Which run supplies the first value when the two current keys are equal?

Output:

```text
1 1 3 4 5
```

The input splits into 5, 1 and 4, 1, 3. After sorting the halves, merge_runs receives 1, 5 and 1, 3, 4. It first chooses the left 1 on equality. It then takes 1, 3 and 4 from the right, followed by 5. The finished array contains both occurrences of 1.

### Merge two sorted runs

- Line 9. Start at the first value of each run. The sorted runs are [1, 5] and [1, 3, 4]. (Left index = 0, Right index = 2, Scratch prefix = —)
- Line 11. Copy the left 1. The comparison prefers the left run on equality. (Left index = 1, Right index = 2, Scratch prefix = 1)
- Line 11. Copy the right 1. It is smaller than the current left value 5. (Left index = 1, Right index = 3, Scratch prefix = 1, 1)
- Line 11. Copy the right 3. It is the next smallest unread value. (Left index = 1, Right index = 4, Scratch prefix = 1, 1, 3)
- Line 11. Copy the right 4. The right run is now exhausted. (Left index = 1, Right index = 5, Scratch prefix = 1, 1, 3, 4)
- Line 13. Copy the remaining left 5. There is no other unread value to compare. (Left index = 2, Right index = 5, Scratch prefix = 1, 1, 3, 4, 5)
- Line 32. Print the array after copying back. The scratch prefix now contains all values in order. (Left index = —, Right index = —, Scratch prefix = 1, 1, 3, 4, 5)

**Watch for:** Provide a separate writable scratch array with room for n elements. This implementation uses Θ(n log n) work for n of at least two, an n-element scratch buffer and logarithmic logical call depth. Scratch storage must not overlap the input array. Its cell count is separate from the logical recursive call state.

**Check:** How much temporary array space does the original merge-sort implementation use for n elements?

1. O(1)
2. O(n)

<details><summary>Answer</summary>

O(n). The merge buffer has one slot per input element.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/sorting/2). Change the input to {1, 5, 1, 3, 4}. Replace merge_sort(a, tmp, 5); with merge_runs(a, 2, 5, tmp); and show(a, 5); with show(tmp, 5);. Predict the merged array and run. Identify the left and right input runs.

**Extend the example:** Restore the starter and change the first 5 in a to 4. Predict the two occurrences of 1 and 4 in the final array. Run and check that both values appear twice.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: sorting (included in the explanation above) — Compare ordering, stability, and algorithm families with the course models.

**Optional further reading (internet required):**

- [NIST DADS: sorting](https://xlinux.nist.gov/dads/HTML/sort.html)

Native source: `native/examples/sorting-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=sorting-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 13.3 Quicksort and pivot selection

Partition a range around a pivot before sorting its subranges. Here the last element provides the pivot. Partition places strictly smaller values to its left and all other values to its right.

boundary marks the end of the known smaller region. Before checking j, every scanned element between boundary and j is at least the pivot. A smaller value moves to boundary and advances it. At the end, place the pivot at boundary. The complete quick function skips the pivot and sorts the two smaller regions. Calls with fewer than two elements return immediately. Balanced splits give Θ(n log n) work. Repeated extreme splits give Θ(n²) work and linear logical call depth.

### main.c

```c
#include <stdio.h>

void show(const int *a, size_t n) {
  for (size_t i = 0; i < n; ++i)
    printf("%s%d", i ? " " : "", a[i]);
  puts("");
}
size_t partition(int *a, size_t n) {
  int pivot = a[n - 1];
  size_t boundary = 0;
  for (size_t j = 0; j + 1 < n; ++j)
    if (a[j] < pivot) {
      int t = a[j];
      a[j] = a[boundary];
      a[boundary++] = t;
    }
  a[n - 1] = a[boundary];
  a[boundary] = pivot;
  return boundary;
}

size_t quick(int *a, size_t n) {
  if (n < 2) return 0;
  size_t boundary = partition(a, n);
  size_t left = quick(a, boundary);
  size_t right = quick(a + boundary + 1, n - boundary - 1);
  return n - 1 + left + right;
}

int main(void) {
  int a[] = {5, 2, 4, 1, 3};
  quick(a, 5);
  show(a, 5);
  return 0;
}
```

**Predict before running:** Where will the first pivot land if it is equal to the minimum?

Output:

```text
1 2 3 4 5
```

For 5, 2, 4, 1 and 3 the pivot is 3. The scan moves 2 and 1 to the left. Placing the pivot produces 2, 1, 3, 5, 4. The two subranges still need sorting. The complete call finishes with 1, 2, 3, 4, 5.

### Partition fixes one pivot position

Which regions still need sorting after the first partition?

The supplied array starts as 5, 2, 4, 1, 3. The last value, 3, is the pivot. The first partition leaves 2, 1 to its left, 3 at index 2, and 5, 4 to its right. The left values are smaller than 3; the right values are greater than or equal to 3. Recursive calls sort the two outer regions and exclude the pivot. This intermediate state differs from the program’s final sorted output.

This is the state after the first partition of the unchanged starter, not the final output or a trace of edited code.

### Follow the first partition

- Line 10. Save pivot 3 and begin the scan. No smaller values have been classified. (Array = 5, 2, 4, 1, 3, Boundary = 0, Scan or pivot = pivot=3)
- Line 12. Inspect 5. It is greater than the pivot. (Array = 5, 2, 4, 1, 3, Boundary = 0, Scan or pivot = j=0)
- Line 15. Move 2 into the smaller region. The boundary advances. (Array = 2, 5, 4, 1, 3, Boundary = 1, Scan or pivot = j=1)
- Line 12. Inspect 4. It stays outside the smaller region. (Array = 2, 5, 4, 1, 3, Boundary = 1, Scan or pivot = j=2)
- Line 15. Move 1 into the smaller region. The boundary advances again. (Array = 2, 1, 4, 5, 3, Boundary = 2, Scan or pivot = j=3)
- Line 17. Move 4 to the last slot. The pivot is still saved in its own variable. (Array = 2, 1, 4, 5, 4, Boundary = 2, Scan or pivot = pivot=3)
- Line 18. Place the saved pivot at index 2. The two remaining regions need sorting. (Array = 2, 1, 3, 5, 4, Boundary = 2, Scan or pivot = pivot=3)

**Watch for:** This simple partition degenerates on many equal keys. Three-way partitioning is one useful improvement. The partition helper requires a nonempty valid range. Three-way partitioning can group equal elements together without recursively sorting that middle group.

**Check:** Does choosing the final element guarantee balanced partitions?

1. No
2. Yes

<details><summary>Answer</summary>

No. On increasing distinct input the last pivot is the maximum. The first partition leaves n − 1 elements to its left and none to its right.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/sorting/3). Set a to {5, 5, 5, 1, 1}. Replace quick(a, 5); with printf("position=%zu\n", partition(a, 5));. Predict the pivot position and run. Check that values equal to the pivot belong to the right of that chosen pivot.

**Extend the example:** Restore the original quick call but save its return in a size_t named comparisons. Add printf("comparisons=%zu\n", comparisons); after show. Compare the original array, {1, 2, 3, 4, 5}, and {4, 4, 4, 4, 4}. Explain which splits lead to repeated work.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: sorting (included in the explanation above) — Compare ordering, stability, and algorithm families with the course models.

**Optional further reading (internet required):**

- [NIST DADS: sorting](https://xlinux.nist.gov/dads/HTML/sort.html)

Native source: `native/examples/sorting-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=sorting-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 13.4 Stability, in-place algorithms, and memory costs

A stable sort preserves the relative order of records that compare equal. An in-place sort uses little extra storage under a stated accounting convention.

Each record has a sort key and a tag that identifies it. Insertion shifts an earlier record only when its key is greater than the saved key. This leaves equal records in their original order. A greater-or-equal condition can shift an equal record past the saved record. Selection can also change that order with a swap. Selection illustrates the risk: swapping the minimum 1C to the front of 2A, 2B, 1C produces 1C, 2B, 2A.

### main.c

```c
#include <stdio.h>

int main(void) {
  struct Item {
    int key;
    char tag;
  } a[] = {{2, 'A'}, {1, 'B'}, {2, 'C'}};
  for (size_t i = 1; i < 3; ++i) {
    struct Item x = a[i];
    size_t j = i;
    while (j && a[j - 1].key > x.key) {
      a[j] = a[j - 1];
      --j;
    }
    a[j] = x;
  }
  for (size_t i = 0; i < 3; ++i)
    printf("%d%c%s", a[i].key, a[i].tag, i == 2 ? "\n" : " ");
  return 0;
}
```

**Predict before running:** What happens to the two tags with key 2 if the comparison includes equality?

Output:

```text
1B 2A 2C
```

The input holds 2A, 1B and 2C. The first insertion places 1B before 2A. The strict comparison preserves 2A before 2C. The output shows both the key order and the two tagged records.

**Extra storage used by the supplied methods**

| Method | Temporary data | Logical call depth |
| --- | --- | --- |
| Insertion | One saved record and indexes | Constant |
| Merge sort | One n-element scratch array | Logarithmic |
| Quicksort | A saved pivot and indexes per call | Logarithmic on balanced splits, linear on repeated extreme splits |

### Equal keys keep their original order

After sorting by key, does tag A still come before tag C?

The input records are key 2 tag A, key 1 tag B, and key 2 tag C. Stable insertion sorting produces 1B, 2A, 2C. The equal-key records 2A and 2C retain their input order. The comparison moves only strictly greater keys. Moving greater-or-equal keys instead would allow C to pass A.

Tags identify records; they are not an additional sort key. The supplied code demonstrates insertion sort with a strict > comparison.

**Watch for:** Sorted keys alone cannot reveal whether a sort is stable.

**Check:** What must remain ordered for a stable sort?

1. Every record’s original array index
2. The original order among equal keys

<details><summary>Answer</summary>

The original order among equal keys. Stability describes relative order among equal keys even when their positions change.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/sorting/4). Change only a[j - 1].key > x.key to a[j - 1].key >= x.key. Predict the positions of tags A and C, then run. Compare the key order and tag order separately.

**Extend the example:** Restore the original comparison and give all three records key 2. Run it, then try >= again. Use the tags to check how each comparison treats equal keys.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: sorting (included in the explanation above) — Compare ordering, stability, and algorithm families with the course models.

**Optional further reading (internet required):**

- [NIST DADS: sorting](https://xlinux.nist.gov/dads/HTML/sort.html)

Native source: `native/examples/sorting-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=sorting-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 13.5 Using qsort safely

Use the callback contract from Chapter 9 to sort a complete array. Pass the element count, element size and compare_int to qsort.

The comparison callback receives element addresses as const void pointers. compare_int converts them to pointers to const int. A negative, zero or positive result orders the two values. Subtracting the results of two Boolean comparisons produces the sign without subtracting the potentially extreme keys. The library chooses the algorithm and the relative order of ties.

### main.c

```c
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>

int compare_int(const void *x, const void *y) {
  int a = *(const int *)x, b = *(const int *)y;
  return (a > b) - (a < b);
}

int main(void) {
  int a[] = {INT_MAX, -7, 0, INT_MIN};
  qsort(a, 4, sizeof a[0], compare_int);
  printf("ordered=%d extremes=%d\n",
         a[0] <= a[1] && a[1] <= a[2] && a[2] <= a[3],
         a[0] == INT_MIN && a[3] == INT_MAX);
  return 0;
}
```

**Predict before running:** What remains true if the input contains two INT_MIN values?

Output:

```text
ordered=1 extremes=1
```

The input contains INT_MAX, −7, 0 and INT_MIN. The output checks nondecreasing order and the two extremes. To check that every value survived, inspect the complete array and compare the number of occurrences of each value.

**Watch for:** Casting an incompatible callback type does not make the function call valid. Supply the actual element size and count of initialized elements, with a consistent comparison function.

**Check:** Why avoid returning a-b for arbitrary int keys?

1. Signed subtraction can overflow
2. qsort requires a Boolean return value

<details><summary>Answer</summary>

Signed subtraction can overflow. Only the sign is needed, and relational comparisons avoid the overflow.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/sorting/5). Change -7 to INT_MIN. Predict ordered= and extremes=. Run, then add for (size_t i = 0; i < 4; ++i) printf("%d\n", a[i]); before return 0;. Compare the printed values with the input, including the two copies of the minimum.

**Extend the example:** Change the callback to return (a < b) - (a > b);. Predict the descending array. The original ordered check expects ascending order, so use the full array output to verify your edit.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read qsort(3)](../../manuals/qsort.3.txt) (included) — Check comparator results, element widths, and the absence of a stability guarantee.
- Course notes: sorting (included in the explanation above) — Compare ordering, stability, and algorithm families with the course models.

**Optional further reading (internet required):**

- [NIST DADS: sorting](https://xlinux.nist.gov/dads/HTML/sort.html)

**Use the documentation (optional):** What signs must a qsort comparator return, and does qsort promise stable ordering of equal elements?

<details><summary>Compare your answer</summary>

Return a negative value, zero, or a positive value for less than, equivalent, or greater than. qsort does not promise stability. Avoid subtraction that can overflow in a comparator.

</details>

Native source: `native/examples/sorting-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=sorting-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 13.6 Comparisons, moves, and input order

Input order changes work even when both algorithms receive the same input length. This program counts key comparisons in insertion and merge sort, and rightward shifts in insertion sort.

Insertion increments comparisons just before testing a[j - 1] <= x, including a test that stops shifting. It increments shifts after a rightward assignment. Merge increments comparisons only when both runs have unread elements and the next two keys are compared. These counts use explicit operations; merge also copies remaining values and copies scratch data back. Compare each metric independently.

### main.c

```c
#include <stdio.h>

typedef struct { size_t comparisons, shifts; } Work;

void insertion(int *a, size_t n, Work *work) {
  for (size_t i = 1; i < n; ++i) {
    int x = a[i];
    size_t j = i;
    while (j > 0) {
      ++work->comparisons;
      if (a[j - 1] <= x) break;
      a[j] = a[j - 1];
      --j;
      ++work->shifts;
    }
    a[j] = x;
  }
}

void merge_runs(const int *a, size_t m, size_t n, int *tmp,
                Work *work) {
  size_t i = 0, j = m, k = 0;
  while (i < m && j < n) {
    ++work->comparisons;
    tmp[k++] = a[i] <= a[j] ? a[i++] : a[j++];
  }
  while (i < m) tmp[k++] = a[i++];
  while (j < n) tmp[k++] = a[j++];
}

void merge_sort(int *a, int *tmp, size_t n, Work *work) {
  if (n < 2) return;
  size_t m = n / 2;
  merge_sort(a, tmp, m, work);
  merge_sort(a + m, tmp + m, n - m, work);
  merge_runs(a, m, n, tmp, work);
  for (size_t i = 0; i < n; ++i) a[i] = tmp[i];
}

void show(const int *a, size_t n) {
  for (size_t i = 0; i < n; ++i)
    printf("%s%d", i ? " " : "", a[i]);
  puts("");
}

int main(void) {
  int a[] = {4, 3, 2, 1}, b[] = {4, 3, 2, 1}, tmp[4];
  Work iw = {0, 0}, mw = {0, 0};
  insertion(a, 4, &iw);
  merge_sort(b, tmp, 4, &mw);
  show(a, 4);
  show(b, 4);
  printf("insertion comparisons=%zu shifts=%zu\n", iw.comparisons, iw.shifts);
  printf("merge comparisons=%zu\n", mw.comparisons);
  return 0;
}
```

**Predict before running:** How many insertion shifts and comparisons will an already sorted four-element input need?

Output:

```text
1 2 3 4
1 2 3 4
insertion comparisons=6 shifts=6
merge comparisons=4
```

Both input arrays start with 4, 3, 2 and 1. Insertion needs 1, 2 and 3 shifts and six key comparisons. Merge compares once for each two-element half and twice for the final merge, for four key comparisons. Both sorted rows contain all four values.

**Watch for:** A count labeled moves is ambiguous unless you define whether final placement and swaps count once or multiple times.

**Check:** What does the shifts counter in the insertion-sort example count?

1. Every executed C statement
2. Rightward shifts of existing elements

<details><summary>Answer</summary>

Rightward shifts of existing elements. The counter changes only inside the shift loop.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/sorting/6). Set both initializers to {1, 2, 3, 4}. Predict the two sorted rows and counters. Run and compare with the original. Repeat with {1, 3, 2, 4} to isolate the one rightward shift.

**Extend the example:** Give both arrays {3, 1, 3, 2}. Predict the complete output, including both occurrences of 3. Then compare the counts. Explain which operations the merge comparison count excludes.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: sorting (included in the explanation above) — Compare ordering, stability, and algorithm families with the course models.

**Optional further reading (internet required):**

- [NIST DADS: sorting](https://xlinux.nist.gov/dads/HTML/sort.html)

Native source: `native/examples/sorting-6.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=sorting-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

Implement insertion sort, merge two sorted runs and partition around the last value. Then compare work counts on identical inputs in the workshop.

### Insertion sort

Edit `native/exercises/sort.c`, then run:

```sh
make exercise EXERCISE=sort
```

### Merge two sorted runs

Edit `native/exercises/merge-runs.c`, then run:

```sh
make exercise EXERCISE=merge-runs
```

### Partition around the last value

Edit `native/exercises/partition-values.c`, then run:

```sh
make exercise EXERCISE=partition-values
```

## Build it yourself

Compare sorting work on identical input copies.

1. The supplied editor contains instrumented insertion and merge sort. Read the two comparison increments and the insertion shift increment.
2. Run the unchanged reverse-order input. Set both initializers to {1, 2, 3, 4} and then {3, 1, 3, 2}. Before each run, predict both sorted rows and all three counters.
3. Extend show to print a label identifying the algorithm. Keep the original input copies identical, then test {4, 4, 4, 4} and compare the results.

### Check your work

- Both output rows must preserve the values and their multiplicities. The first three input orders should produce 1 2 3 4, 1 2 3 4 and 1 2 3 3.
- On reverse distinct input the counts are insertion comparisons 6, shifts 6 and merge comparisons 4. On sorted distinct input the counts are insertion comparisons 3, shifts 0 and merge comparisons 4.
- Record each kind of operation separately. These counts are not elapsed times.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=sorting-6
```

Chapter workspace command: `make chapter CHAPTER=sorting`.

Generated from dist/part3.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/sorting
