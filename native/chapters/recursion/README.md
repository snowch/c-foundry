# Chapter 14: Recursion and divide and conquer

Part 3: Learn to reason about algorithms. Teaching baseline: C17.

Learn how a function calls itself on a smaller problem, how callers wait for the result, and how to reason about termination and extra storage. Traverse a small tree and compare recursive and explicit stacks.

## Outcomes

- Identify a base case and a decreasing measure.
- Account for recursive auxiliary space.
- Traverse a directory-like tree without assuming parent data disappears.

## 14.1 Base cases and recursive progress

A recursive function calls itself. A base case returns without another recursive call, and every recursive path must progress toward a base case.

For nonnegative n, factorial is n × (n − 1) × … × 1, with 0! = 1. For n at least two, multiply n by factorial(n − 1). At n below two, return 1. Each recursive call reduces n by one, so it reaches the base case. The supported input range is 0 through 8: even an unsigned int with the smallest range ISO C permits can represent 8! = 40320. Larger inputs may wrap to incorrect results or exhaust execution resources.

### Recursive calls keep unfinished work

Each call waits for the smaller subproblem to return.

factorial(3) needs 3 times factorial(2). factorial(2) needs 2 times factorial(1). The base case factorial(1) returns 1. Unwinding returns 2 to the waiting outer call, which returns 6. Each active call has its own local state.

This illustrates the course’s small checked factorial domain, not an arbitrary-precision calculation.

### main.c

```c
#include <stdio.h>

unsigned factorial(unsigned n) {
  if (n < 2) return 1;
  return n * factorial(n - 1);
}

int main(void) {
  printf("zero=%u five=%u\n", factorial(0), factorial(5));
  return 0;
}
```

**Predict before running:** What value returns from the deepest call during factorial(4)?

Output:

```text
zero=1 five=120
```

factorial(0) immediately returns 1. factorial(5) descends through 4, 3, 2 and 1. The base case returns 1, and the unfinished multiplications produce 2, 6, 24 and 120 on return.

**Watch for:** A base case must be reachable. Mathematical termination and available execution resources are separate requirements.

**Check:** In factorial, what decreases on each recursive call made when n is at least 2?

1. n, the argument
2. The size of the result

<details><summary>Answer</summary>

n, the argument. Each recursive call receives n−1 only when n is at least two.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recursion/1). In main.c, replace factorial(5) with factorial(4) and rename five= to four=. Predict the result, run and draw the calls and multiplications. Explain why zero= still reports 1.

**Extend the example:** Change the second call to factorial(1) and rename its label. Predict and test the other input that reaches the base case immediately.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: recursion (included in the explanation above) — Identify base cases and progress toward them.

**Optional further reading (internet required):**

- [NIST DADS: recursion](https://xlinux.nist.gov/dads/HTML/recursion.html)

**Use the documentation (optional):** Which two parts of a recursive algorithm prevent the same subproblem from recurring forever?

<details><summary>Compare your answer</summary>

A terminating base case and recursive steps that make progress toward it. A base case alone is insufficient if reachable steps never approach it.

</details>

Native source: `native/examples/recursion-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recursion-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 14.2 Drawing the call stack

Each recursive call has its own parameters and local state. Trace entry and return to distinguish the active call from its caller.

visit(n) prints enter n, then calls visit(n − 1) if n is nonzero. Its own parameter n stays unchanged while the child invocation runs. At n=0, the function prints leave 0 and returns. Every suspended caller resumes after the recursive call and prints its own leave line. An active invocation has entered and has yet to return. At the deepest point there are n + 1 active visit invocations, excluding main and runtime calls. Logical depth and compiled machine stack bytes are separate measures.

### main.c

```c
#include <stdio.h>

void visit(unsigned n) {
  printf("enter %u\n", n);
  if (n)
    visit(n - 1);
  printf("leave %u\n", n);
}

int main(void) {
  visit(2);
  return 0;
}
```

**Predict before running:** How many active visit invocations will there be when enter 0 appears?

Output:

```text
enter 2
enter 1
enter 0
leave 0
leave 1
leave 2
```

With visit(2), active invocations are successively [2], [2, 1] and [2, 1, 0]. The base invocation prints leave 0 and returns. The two suspended callers print leave 1 and leave 2, respectively.

### Follow the active invocations

- Line 4. Enter with n=2. The main function has called visit(2). (Active visit calls = 2, Depth = 1)
- Line 4. Enter with n=1. visit(2) is suspended at the call. (Active visit calls = 2 → 1, Depth = 2)
- Line 4. Enter with n=0. Both callers wait at the call. (Active visit calls = 2 → 1 → 0, Depth = 3)
- Line 7. Print leave 0. The base invocation skips the call and is still active until return. (Active visit calls = 2 → 1 → 0, Depth = 3)
- Line 7. Resume with n=1. The n=0 invocation has returned. (Active visit calls = 2 → 1, Depth = 2)
- Line 7. Resume with n=2. The n=1 invocation has returned. (Active visit calls = 2, Depth = 1)
- Line 12. Return to main. All visit invocations have returned. (Active visit calls = —, Depth = 0)

**Watch for:** The trace describes logical call nesting, not a portable memory-address layout of the native stack.

**Check:** In the original visit(2) trace, which call returns first?

1. The initial call with n=2
2. The base-case call with n=0

<details><summary>Answer</summary>

The base-case call with n=0. A caller cannot continue past the recursive call until the invocation returns. visit returns no value.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recursion/2). Change visit(2) to visit(3). Predict every enter and leave line, then run. Draw the active invocations, including the base case, just after enter 0.

**Extend the example:** Restore the starter and change visit(2) to visit(0). Explain why there is only one enter and one leave.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: recursion (included in the explanation above) — Identify base cases and progress toward them.

**Optional further reading (internet required):**

- [NIST DADS: recursion](https://xlinux.nist.gov/dads/HTML/recursion.html)

Native source: `native/examples/recursion-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recursion-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 14.3 Recursive versus iterative implementations

A loop can sometimes replace recursion with a compact accumulator. Compare two factorial implementations on a small bounded domain.

The recursive version returns 1 for n less than two and otherwise multiplies n by factorial(n − 1). The loop starts result at 1 and multiplies by i from 2 through n. On the domain 0 through 8, all mathematical results fit in every ISO C unsigned int. The loop has constant modeled auxiliary storage and the direct recursive version has linear logical active call depth. The multiplication takes place after the recursive call returns. C does not guarantee that compilers remove recursive call frames, and actual compiled machine stack usage can differ from source-level nesting.

### main.c

```c
#include <stdio.h>

unsigned factorial(unsigned n) {
  if (n < 2) return 1;
  return n * factorial(n - 1);
}
unsigned factorial_loop(unsigned n) {
  unsigned result = 1;
  for (unsigned i = 2; i <= n; ++i)
    result *= i;
  return result;
}

int main(void) {
  printf("recursive=%u iterative=%u\n", factorial(6), factorial_loop(6));
  return 0;
}
```

**Predict before running:** What value must both functions return for input 0?

Output:

```text
recursive=720 iterative=720
```

The two functions display 720 for n=6. This checks one input. Compare each function with an independently calculated table for all nine inputs to check the full supported domain.

**Watch for:** Changing control flow does not change the arithmetic bounds. An unsigned wrap can yield an incorrect factorial.

**Check:** Does C require tail-call elimination?

1. No
2. Yes

<details><summary>Answer</summary>

No. An implementation may preserve a call frame for each recursive call.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recursion/3). Change both input arguments from 6 to 8. Predict the result and compare the output. Then use the provided table in the extension to check the entire small domain.

**Extend the example:** Before return 0; in main, add unsigned expected[] = {1, 1, 2, 6, 24, 120, 720, 5040, 40320}; then for (unsigned i = 0; i <= 8; ++i) printf("%u %d %d\n", i, factorial(i) == expected[i], factorial_loop(i) == expected[i]);. Run and check both flags in every row.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: recursion (included in the explanation above) — Identify base cases and progress toward them.

**Optional further reading (internet required):**

- [NIST DADS: recursion](https://xlinux.nist.gov/dads/HTML/recursion.html)

Native source: `native/examples/recursion-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recursion-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 14.4 Recursion trees and simple recurrences

Draw each recursive call as a node in a tree. A recurrence describes its work using the children’s work and the work performed by the call itself.

For positive input n, count_tree splits n into n / 2 and n − n / 2 until each child has size 1. There are n leaves and n − 1 internal nodes, for 2n − 1 total nodes. The statement ++*nodes increments the pointed-to counter, so each call counts once. That is constant work per node and Θ(n) work in total. Merge sort instead performs linear combine work at each internal node. For powers of two, its recurrence is T(n)=2T(n/2)+Θ(n), with constant base cost. At each full internal level, the sizes sum to n, and there are Θ(log n) levels. The resulting work is Θ(n log n). Uneven splits differ by at most one and have the same asymptotic bound.

### Count calls at each split depth

For eight elements, four depths contain fifteen calls and eight leaves.

Start with one call of size eight at depth zero. It creates two calls of size four at depth one, then four calls of size two at depth two, then eight calls of size one at depth three. Size-one calls are leaves. Adding the call counts gives fifteen; the final depth has eight leaves. The table counts calls, not elapsed time or merge operations.

This is the power-of-two split fixture. A merge-sort combine step adds work not counted by this program.

### main.c

```c
#include <stdio.h>

void count_tree(unsigned n, unsigned *nodes, unsigned *leaves) {
  ++*nodes;
  if (n < 2) {
    ++*leaves;
    return;
  }
  count_tree(n / 2, nodes, leaves);
  count_tree(n - n / 2, nodes, leaves);
}

int main(void) {
  unsigned nodes = 0, leaves = 0;
  count_tree(8, &nodes, &leaves);
  printf("nodes=%u leaves=%u\n", nodes, leaves);
  return 0;
}
```

**Predict before running:** For n=7, what are the sizes of the first two child problems?

Output:

```text
nodes=15 leaves=8
```

At n=8, there is one size-8 node, two size-4 nodes, four size-2 nodes and eight size-1 leaves. The program reports 15 nodes and 8 leaves. A model in which each internal node performs work proportional to its size would add eight units at each of the three internal levels.

**Separate node count and modeled merge work for n=8**

| Depth | Nodes | Size per node | Modeled combine units |
| --- | --- | --- | --- |
| 0 | 1 | 8 | 8 |
| 1 | 2 | 4 | 8 |
| 2 | 4 | 2 | 8 |
| 3 | 8 | 1 | 0 |

**Watch for:** Two recursive calls do not by themselves imply exponential work; their argument sizes matter.

**Check:** Why does splitting into two roughly half-sized problems differ from two calls on n − 1?

1. The child problems shrink much faster
2. Both have two calls so their growth must be the same

<details><summary>Answer</summary>

The child problems shrink much faster. A recurrence must describe sizes and nonrecursive work, not just call count.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recursion/4). Change count_tree(8, &nodes, &leaves) to use 7. Predict both counts and draw the first split into 3 and 4. Run and explain why the size-1 leaf count remains equal to n.

**Extend the example:** Run separately with the positive inputs 1, 4, 8 and 16. Compare the node count with the sum of subproblem sizes at internal levels. An input of 0 would also stop immediately, yielding one node and one leaf; the formulas apply to n at least 1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: recursion (included in the explanation above) — Identify base cases and progress toward them.
- Course notes: Big O (included in the explanation above) — Read an asymptotic bound as a growth claim, not an exact operation count.

**Optional further reading (internet required):**

- [NIST DADS: recursion](https://xlinux.nist.gov/dads/HTML/recursion.html)
- [NIST DADS: Big O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)

Native source: `native/examples/recursion-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recursion-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 14.5 Recursive directory-like tree traversal

A rooted tree connects each node to its children without cycles. A leaf has no children. The example models directory names in memory. The depth counts edges from the root.

Each Node has a name, a pointer to an array of child Nodes and a child count. The traversal borrows names and arrays, so they must remain valid. walk prints the current node and then visits each child in array order: preorder. A leaf has count zero, so its child pointer is never dereferenced. For V nodes and height h measured in edges, there are Θ(V) visits and O(h + 1) logical active call depth. Indentation adds work according to each node’s depth, and name printing depends on its length. General graphs can contain cycles or shared nodes and need a visited policy.

### main.c

```c
#include <stdio.h>

typedef struct Node {
  const char *name;
  const struct Node *children;
  size_t count;
} Node;
void walk(const Node *node, unsigned depth) {
  for (unsigned i = 0; i < depth; ++i)
    printf("  ");
  puts(node->name);
  for (size_t i = 0; i < node->count; ++i)
    walk(&node->children[i], depth + 1);
}

int main(void) {
  Node files[] = {{"main.c", NULL, 0}, {"db.c", NULL, 0}};
  Node root = {"src", files, 2};
  walk(&root, 0);
  return 0;
}
```

**Predict before running:** How many spaces will precede a file two edges below the root?

Output:

```text
src
  main.c
  db.c
```

The tree has root src and children main.c and db.c. walk(&root, 0) prints src without indentation. Each child has depth 1 and prints two spaces followed by its name, then returns. The program opens no filesystem directory.

**Watch for:** Use a valid finite tree with live borrowed arrays and names. External structures require validation and resource limits.

**Check:** What controls the active recursion depth?

1. The tree’s height
2. Only the number of siblings

<details><summary>Answer</summary>

The tree’s height. Calls remain active along the current root-to-node path.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/recursion/5). Append {"util.c", NULL, 0} in the files array and change root’s count from 2 to 3. Predict the output and run. Explain why the three files use identical indentation.

**Extend the example:** Restore the starter. Above Node files[], add Node nested[] = {{"util.c", NULL, 0}};. Append {"include", nested, 1} to files and set root’s child count to 3. Predict and run. Check the indentation of include and util.c.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: recursion (included in the explanation above) — Identify base cases and progress toward them.

**Optional further reading (internet required):**

- [NIST DADS: recursion](https://xlinux.nist.gov/dads/HTML/recursion.html)

Native source: `native/examples/recursion-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=recursion-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Compare recursive and explicit-stack preorder traversal.

1. Use the sample tree in the editor. The recursive walk requires a non-null node. Add a wrapper that skips traversal when its root is NULL. Then add the nested directory from the lesson.
2. Write an explicit stack using an array of 16 entries, each holding a node pointer and its depth. Start with zero entries for an empty tree, or push the root at depth 0. Check capacity before each push and report a failed traversal if it would overflow.
3. Pop the last entry, print its node and push its children in reverse array order so the first child is popped next. Track peak pending entries. In the recursive version track the greatest number of active invocations, counting the root as one.
4. Use an empty tree, one leaf, and a root with three children, one of which has its own child. Do not traverse structures that contain cycles.

### Check your work

- The empty tree has no visits and both peak counts equal zero. A leaf has one visit and both peaks equal one.
- Both traversal methods must print the same preorder including indentation. Pending stack entries can exceed the recursive call depth on a wide tree; the counts measure different kinds of logical state.
- Choose a tree that exceeds the pending-entry capacity and verify that the explicit implementation rejects the push without writing outside the array.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=recursion-5
```

Chapter workspace command: `make chapter CHAPTER=recursion`.

Generated from dist/part3.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/recursion
