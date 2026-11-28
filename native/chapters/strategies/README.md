# Chapter 15: Problem-solving strategies

Part 3: Learn to reason about algorithms. Teaching baseline: C17.

Compare three approaches: enumerate choices, make a greedy choice, or reuse solutions to smaller subproblems. A feasible solution satisfies the problem’s restrictions. An optimal solution also achieves the best possible objective, such as the fewest coins or greatest value.

## Outcomes

- Prune backtracking without discarding valid solutions.
- Disprove a greedy rule with a concrete input.
- Define dynamic-programming states, their dependencies and an evaluation order.
- Use independent bounded enumeration to verify an optimization result.

## 15.1 Brute force and backtracking

Brute force considers possible solutions directly. Backtracking builds choices incrementally and stops exploring a branch if it cannot contain a solution.

Subset sum asks whether some subset adds to a target. Each array element can be included once or excluded. In subset, i is the next index and remaining is the amount still needed. Zero remaining succeeds immediately. At i == n with nonzero remaining, no choices remain. With the stated nonnegative int values and target, a negative remaining also cannot succeed. Otherwise include a[i] or exclude it, advancing i in both calls. The subtraction is representable because both operands at that point are nonnegative int values. The || operator skips the exclude call if the include call succeeds. For a valid array, 0 ≤ i ≤ n; worst-case work grows as O(2ⁿ) and logical call depth as O(n).

### main.c

```c
#include <stdbool.h>
#include <stdio.h>

bool subset(const int *a, size_t n, size_t i, int remaining, size_t *calls) {
  ++*calls;
  if (remaining == 0)
    return true;
  if (i == n || remaining < 0)
    return false;
  return subset(a, n, i + 1, remaining - a[i], calls) ||
         subset(a, n, i + 1, remaining, calls);
}

int main(void) {
  int a[] = {2, 4, 7};
  size_t calls6 = 0, calls5 = 0;
  bool found6 = subset(a, 3, 0, 6, &calls6);
  bool found5 = subset(a, 3, 0, 5, &calls5);
  printf("target6=%d calls=%zu\n", found6, calls6);
  printf("target5=%d calls=%zu\n", found5, calls5);
  return 0;
}
```

**Predict before running:** Which two values reach target 6 before any exclude branch is taken?

Output:

```text
target6=1 calls=3
target5=0 calls=13
```

For [2, 4, 7] and target 6, include 2 and then 4. Three invocations suffice because the remainder reaches zero. Neither alternative after a successful include is evaluated. Target 5 has no solution and this traversal visits thirteen invocations. The results report success and the entered-call count; the chosen subset is inferred from the trace.

### Follow a successful choice path

- Line 5. Start at the first element. The target is 6. (Index i = 0, Remaining = 6, Included values = —)
- Line 10. Include 2 and enter the next invocation. The remaining amount is now 4. (Index i = 1, Remaining = 4, Included values = 2)
- Line 10. Include 4 and enter the next invocation. The remaining amount is now 0. (Index i = 2, Remaining = 0, Included values = 2, 4)
- Line 7. Return success from the base case. The preceding || expressions skip their exclude alternatives. (Index i = 2, Remaining = 0, Included values = 2, 4)
- Line 19. Report the successful result. Three invocations were entered. (Index i = —, Remaining = —, Included values = 2, 4)

**Watch for:** Pruning a negative remainder depends on nonnegative values. With [7, −2] and target 5, the negative remainder after including 7 could be recovered by including −2. Use the supplied nonnegative input contract.

**Check:** Why may subset reject a branch when remaining < 0 for the supplied nonnegative values?

1. All input values are nonnegative
2. Recursion always permits pruning

<details><summary>Answer</summary>

All input values are nonnegative. The remaining sum cannot be increased by including another nonnegative value.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/strategies/1). Replace the first target 6 in the subset call with 11 and rename target6= to target11=. Predict the two success flags, then run and find a witness. Repeat with target 1 and the matching label.

**Extend the example:** Remove remaining < 0 from the rejection condition for these small bounded values. Compare the flags and calls for targets 5 and 6. Explain how pruning and short-circuit success can affect the count differently.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: backtracking (included in the explanation above) — Identify the choices explored, rejected partial candidates, and restoration of state.

**Optional further reading (internet required):**

- [NIST DADS: backtracking](https://xlinux.nist.gov/dads/HTML/backtrack.html)

Native source: `native/examples/strategies-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=strategies-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 15.2 Greedy choices and counterexamples

A greedy algorithm makes a locally attractive choice without reconsidering it. Its optimality depends on the problem.

Suppose unlimited copies of coins worth 1, 3 and 4 are available. The objective is to make an exact nonnegative amount with as few coins as possible. Greedy takes the largest denomination that fits. For amount 6 it takes 4, 1 and 1. Two coins of denomination 3 provide a strictly better feasible solution. One counterexample refutes optimality of this rule for these denominations. Because all coins are positive and one has value 1, every nonnegative target is reachable in the fixture.

### main.c

```c
#include <stdio.h>

int main(void) {
  int coins[] = {4, 3, 1}, remaining = 6, count = 0;
  int witness_count = 2;
  for (size_t i = 0; i < 3; ++i)
    while (remaining >= coins[i]) {
      printf("take %d\n", coins[i]);
      remaining -= coins[i];
      ++count;
    }
  printf("greedy=%d remaining=%d witness_count=%d\n", count, remaining, witness_count);
  return 0;
}
```

**Predict before running:** For target 7, which two coins will greedy take?

Output:

```text
take 4
take 1
take 1
greedy=3 remaining=0 witness_count=2
```

The outer loop visits the descending denominations, and the inner loop subtracts each while it fits. The starter prints 4, 1, 1, count 3 and remaining 0. The witness_count is the supplied length of the alternative 3 + 3. It is specific to this target and is independent of the greedy algorithm.

**Watch for:** A feasible result can have a higher cost than another feasible result. With a denomination set lacking coin 1, remaining must also be checked.

**Check:** What does one valid counterexample establish?

1. No greedy algorithm can ever work
2. The greedy rule is not always optimal

<details><summary>Answer</summary>

The greedy rule is not always optimal. It refutes this rule under the stated domain, not all greedy methods.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/strategies/2). Set remaining to 7. Predict the sequence and count before running. The alternative witness 4 + 3 also costs two coins, so witness_count stays 2. No denomination equals 7, which independently establishes that two is optimal for this specific target.

**Extend the example:** Change the smallest coin from 1 to 2 and use amount 5. Greedy takes 4 and leaves remainder 1; 3 + 2 is a feasible two-coin witness. Read the remaining field before comparing counts.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: greedy algorithms (included in the explanation above) — Distinguish a locally attractive choice from a proof of global correctness.

**Optional further reading (internet required):**

- [NIST DADS: greedy algorithms](https://xlinux.nist.gov/dads/HTML/greedyalgo.html)

Native source: `native/examples/strategies-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=strategies-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 15.3 Bottom-up dynamic programming

Dynamic programming reuses results for overlapping smaller problems. This example fills a table from small amounts to large ones: bottom-up evaluation. Memoization instead computes a state on demand and caches its result.

best[x] is the fewest coins needed to make exactly x with unlimited copies of the positive denominations. Zero coins make amount zero. Every nonzero feasible solution has a last coin c; removing it leaves a solution for x − c. Consider each fitting coin with a reachable predecessor, and minimize best[x − c] + 1. Since c is positive, that predecessor has already been computed. For the fixed amounts 0 through 6, at most six coins are needed in any feasible minimum. The marker 99 represents an unreachable amount. For a positive maximum A and C denominations, the table takes O(AC) work and O(A+1) storage.

### main.c

```c
#include <stdio.h>

enum { UNREACHABLE = 99 };

int main(void) {
  int coins[] = {1, 3, 4}, best[7];
  int target = 6;
  best[0] = 0;
  for (int x = 1; x <= 6; ++x) {
    best[x] = UNREACHABLE;
    for (size_t j = 0; j < 3; ++j) {
      int coin = coins[j];
      if (coin <= x && best[x - coin] != UNREACHABLE) {
        int candidate = best[x - coin] + 1;
        if (candidate < best[x]) best[x] = candidate;
      }
    }
  }
  for (int x = 0; x <= 6; ++x) {
    if (best[x] == UNREACHABLE) printf("%d unreachable\n", x);
    else printf("%d %d\n", x, best[x]);
  }
  if (best[target] == UNREACHABLE) puts("optimal=unreachable");
  else printf("optimal=%d\n", best[target]);
  return 0;
}
```

**Predict before running:** What is the candidate count for amount 6 using coin 3?

Output:

```text
0 0
1 1
2 2
3 1
4 1
5 2
6 2
optimal=2
```

For coins 1, 3 and 4 the table has entries 0, 1, 2, 1, 1, 2, 2. At amount 6, the candidates for coins 1, 3 and 4 are 3, 2 and 3. The minimum is 2, using two coins of denomination 3. The output lists every state and the selected target’s minimum count.

### Three earlier answers feed best[6]

Which last coin gives the fewest coins for amount 6?

With coin values 1, 3, and 4, best[a] means the minimum number of coins for amount a. For amount 6, choosing last coin 1 gives best[5] plus 1, or 3 coins. Last coin 3 gives best[3] plus 1, or 2 coins. Last coin 4 gives best[2] plus 1, or 3 coins. The minimum is 2 coins, achieved by 3 plus 3.

Coin values are positive and reusable in this example. The numbers on the arrows’ endpoints count coins, not time or currency units.

**Watch for:** The marker 99 represents an unreachable predecessor, so the program skips it before arithmetic. A larger general table needs an appropriate sentinel, checked arithmetic and bounds.

**Check:** Why may best[x] use best[x-c]?

1. x-c is an already solved smaller state
2. All table cells initially contain valid answers

<details><summary>Answer</summary>

x-c is an already solved smaller state. Positive coin values and increasing x establish the dependency order.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/strategies/3). Replace denomination 1 with 2 and change target to 5. Predict the table and the target result. Run and inspect the unreachable state for amount 1. Then set target to 1 and confirm the explicit unreachable result.

**Extend the example:** Set target to 0 and check that selecting no coins costs zero. For additional practice, write a recursive solution that stores each computed result in a table using a separate uncomputed marker, and compare it with this table.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: dynamic programming (included in the explanation above) — Check how overlapping subproblems and stored results change the work.

**Optional further reading (internet required):**

- [NIST DADS: dynamic programming](https://xlinux.nist.gov/dads/HTML/dynamicprog.html)

**Use the documentation (optional):** What does memoization retain, and how can it change repeated recursive work?

<details><summary>Compare your answer</summary>

It retains results for previously solved states. Reusing those results avoids recomputing overlapping subproblems; the state definition and dependency structure still determine correctness and space use.

</details>

Native source: `native/examples/strategies-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=strategies-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 15.4 One-dimensional and two-dimensional state

A dynamic-programming state describes the information needed for a subproblem. One amount index suffices for coin change; grid paths need both a row and a column.

Count paths from (0,0) to (r,c) with only right or down moves. The start has one empty path. In an unobstructed grid every other top-row or left-column cell has one path. An interior cell adds its two predecessors, directly above and directly left. The loops visit rows top to bottom and columns left to right, so both counts are ready. The conditional expression selects the boundary value before evaluating an out-of-range predecessor index. For R rows and C columns, the full table uses O(RC) updates and storage. A one-row implementation can use O(C) storage: before updating column c, row[c] still holds the previous row and row[c−1] already holds this row. Bound the dimensions or check addition so counts remain representable.

### Two predecessor cells feed one result

For the unchanged 3×3 grid, the last cell receives three paths from each predecessor.

In a three-by-three grid indexed from zero, ways[1][2] is three and is immediately above ways[2][2]. ways[2][1] is three and is immediately to its left. Their arrows converge on ways[2][2], whose value is six. A final down move comes from the upper cell; a final right move comes from the left cell. These two last-move cases are distinct.

Only right and down moves are allowed; the original grid has no obstacles. Blocking a cell changes these counts.

### main.c

```c
#include <stdio.h>

int main(void) {
  unsigned ways[3][3];
  for (size_t r = 0; r < 3; ++r)
    for (size_t col = 0; col < 3; ++col) {
      ways[r][col] = (r == 0 || col == 0) ? 1 :
        ways[r - 1][col] + ways[r][col - 1];
    }
  for (size_t r = 0; r < 3; ++r)
    printf("%u %u %u\n", ways[r][0], ways[r][1], ways[r][2]);
  return 0;
}
```

**Predict before running:** What will the bottom-right count become if the center is blocked?

Output:

```text
1 1 1
1 2 3
1 3 6
```

For the 3×3 grid the top and left boundaries have value 1. The center has 1 + 1 = 2. The cells to its right and below each have 3; the final cell sums 3 + 3 = 6. The output lists path counts for every cell.

**Watch for:** Reducing space without preserving dependency order can accidentally reuse the current row instead of the previous row.

**Check:** For obstacle-free paths that move only right or down, which earlier cells determine an interior ways cell?

1. Every cell in the grid
2. The cell above and the cell to the left

<details><summary>Answer</summary>

The cell above and the cell to the left. Every valid final move enters from one of those two predecessors.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/strategies/4). Inside the inner loop, insert if (r == 1 && col == 1) { ways[r][col] = 0; continue; } before the assignment. Predict every row and run. This edit handles an interior obstacle; boundary obstacles need a recurrence that checks the start and each available predecessor.

**Extend the example:** For the unobstructed grid use unsigned row[3] = {1, 1, 1};. Print that row, then for each of the remaining two rows update column 1 and column 2 from left to right with row[col] += row[col - 1]. Print both updated rows and compare with the complete table.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: dynamic programming (included in the explanation above) — Check how overlapping subproblems and stored results change the work.

**Optional further reading (internet required):**

- [NIST DADS: dynamic programming](https://xlinux.nist.gov/dads/HTML/dynamicprog.html)

Native source: `native/examples/strategies-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=strategies-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 15.5 0/1 knapsack and update order

The 0/1 knapsack problem maximizes total value subject to a weight capacity. Each item may be chosen at most once. The update order matters.

The weights are 2, 3 and 4 and the values are 3, 4 and 5. For a capacity w, best[w] stores the greatest attainable value using processed items with combined weight at most w. Initially all entries are zero because choosing no items is allowed. For an item of positive weight k and bounded nonnegative value v, choose the larger of keeping best[w] or adding v to the old best[w−k]. Visit w from capacity down to k so the smaller index has yet to be updated for this item. Ascending updates can repeatedly use the current item. For N items and positive numeric capacity W, work is O(NW) and storage O(W+1). The work bound is pseudo-polynomial because W may grow exponentially with its encoded binary length.

### Update direction controls item reuse

One item of weight two and value three can contribute at most once in the 0/1 problem.

Consider only the first item, with weight two and value three; every best cell initially holds zero. Descending capacities visit four before two: best[4] reads the old best[2] of zero and becomes three, then best[2] becomes three. Ascending capacities visit two first: best[2] becomes three, then best[4] reads that changed cell and becomes six. Six counts the same item twice, so it belongs to an unbounded-use variant.

This isolates the first item of the fixture. Capacities count weight units; best values count value units. Upward updates solve a different, reusable-item problem.

### main.c

```c
#include <stdio.h>

int main(void) {
  int weight[] = {2, 3, 4}, value[] = {3, 4, 5}, best[6] = {0};
  for (size_t i = 0; i < 3; ++i)
    for (int w = 5; w >= weight[i]; --w)
      if (best[w - weight[i]] + value[i] > best[w])
        best[w] = best[w - weight[i]] + value[i];
  printf("capacity5=%d\n", best[5]);
  return 0;
}
```

**Predict before running:** Before updating capacity 5 for the first item, which earlier table index is read?

Output:

```text
capacity5=7
```

Before processing the first item, the table is 0, 0, 0, 0, 0, 0. After weight 2 it is 0, 0, 3, 3, 3, 3. After weight 3 it is 0, 0, 3, 4, 4, 7. After weight 4 it is 0, 0, 3, 4, 5, 7. Capacity 5 has value 7 from the first two items. The program reports value only.

**Best values at each capacity after processing each item**

| Processed | 0 | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- | --- |
| None | 0 | 0 | 0 | 0 | 0 | 0 |
| Weight 2 | 0 | 0 | 3 | 3 | 3 | 3 |
| Weight 3 | 0 | 0 | 3 | 4 | 4 | 7 |
| Weight 4 | 0 | 0 | 3 | 4 | 5 | 7 |

**Watch for:** A single item of weight 2 and value 3 at capacity 4 gives value 3 in 0/1 knapsack. With ascending updates it can give 6 because the same item is counted twice.

**Check:** Why does the 0/1 knapsack update visit capacities downward for each item?

1. To avoid reusing the current item
2. To make every knapsack instance greedy

<details><summary>Answer</summary>

To avoid reusing the current item. The source state must exclude the current item for 0/1 semantics.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/strategies/5). Change the third value from 5 to 9. Predict the best value and a feasible choice. Run. Explain how the weight-4 item can win at capacity 5.

**Extend the example:** Restore the values. Set the outer loop bound from 3 to 1, the initial capacity from 5 to 4, and the printed best[5] and label to capacity4. Run, then change the inner loop to for (int w = weight[i]; w <= 4; ++w). Compare value 3 with value 6.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: dynamic programming (included in the explanation above) — Check how overlapping subproblems and stored results change the work.

**Optional further reading (internet required):**

- [NIST DADS: dynamic programming](https://xlinux.nist.gov/dads/HTML/dynamicprog.html)

Native source: `native/examples/strategies-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=strategies-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Reconstruct and verify a feasible optimal item set.

1. Use the knapsack editor and the original three items. Add an int table[4][6] = {{0}} and fill rows i = 1 through 3, capacities w = 0 through 5, from the previous row. Copy table[i - 1][w] first, then for a fitting item replace it if table[i - 1][w - weight[i - 1]] + value[i - 1] is greater.
2. Start at row 3 and capacity 5. Work backwards through rows; if table[i][w] exceeds table[i - 1][w], record item index i - 1 and subtract its weight from w. Otherwise skip that item. Decrease i on every iteration. Keep the full history so earlier states are still available.
3. Print the distinct chosen indexes, sum of weights and sum of values. Independently enumerate the eight subsets with masks 0 through 7, using the same weights and values. For each subset compute weight and value and retain the greatest feasible value.
4. Compare reconstruction and the enumeration maximum for the starter, capacity zero, and a case with two identical-valued items that remain distinct by index.

### Check your work

- The original fixture has indexes 1 and 0 when read backwards, total weight 5 and value 7. Each index appears at most once, total weight is at most capacity, and total value equals the independently enumerated maximum.
- Capacity zero selects nothing. Changing the third value to 9 selects index 2 alone at capacity 5. Equal optimal sets may differ in chosen indexes while satisfying the same value and weight conditions.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=strategies-5
```

Chapter workspace command: `make chapter CHAPTER=strategies`.

Generated from dist/part3.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/strategies
