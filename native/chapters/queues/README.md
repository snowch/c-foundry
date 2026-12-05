# Chapter 17: Stacks and queues

Part 4: Build data structures in C. Teaching baseline: C17.

Learn last-in, first-out removal for stacks and first-in, first-out removal for queues. Build bounded operations, follow circular slots and reject operations while preserving state. Apply a stack to nested brackets and postfix arithmetic.

## Outcomes

- Maintain head, count, and capacity invariants in a ring.
- Reject overflow and underflow without changing state.
- Apply stacks to matching and expression evaluation.

## 17.1 Array-backed stack operations

A stack removes the newest value: last in, first out (LIFO). A queue removes the oldest value: first in, first out (FIFO). Storage choices do not change these removal rules.

The array-backed Stack keeps its live count, which is also the next free index when space remains. push rejects a full stack before writing at count and incrementing. pop rejects an empty stack before decrementing and reading, preserving the caller’s output on rejection. Both use constant logical work with fixed capacity. A linked stack can push and pop at its head; a linked FIFO queue can maintain head and tail pointers. Those operations require allocation and ownership rules. The circular queue lesson implements FIFO with an array.

### Stacks and queues remove from different ends

After adding 10 then 20, which item leaves first?

Both structures receive 10 followed by 20. A stack removes the most recently added item, 20, leaving 10. A queue removes the oldest item, 10, leaving 20. The supplied worked program implements the stack branch and prints popped=20 remaining=1; the queue branch illustrates the contrasting removal rule.

The starter executes the stack branch. The queue branch is a conceptual comparison, not additional output from that program.

### main.c

```c
#include <stdbool.h>
#include <stdio.h>

enum { CAP = 3 };
typedef struct { int data[CAP]; size_t count; } Stack;

bool push(Stack *s, int value) {
  if (s->count == CAP) return false;
  s->data[s->count++] = value;
  return true;
}

bool pop(Stack *s, int *out) {
  if (!s->count) return false;
  *out = s->data[--s->count];
  return true;
}

int main(void) {
  Stack s = {0};
  int out = 0;
  if (!push(&s, 10) || !push(&s, 20) || !pop(&s, &out)) return 1;
  printf("popped=%d remaining=%zu\n", out, s.count);
  return 0;
}
```

**Predict before running:** If 30 is inserted after 20, which value will pop return?

Output:

```text
popped=20 remaining=1
```

The stack has three slots. The two pushes add 10 then 20. Pop reduces count from 2 to 1 and returns value 20. Only 10 remains in the logical stack.

**Watch for:** Check count before decrementing an unsigned size_t or writing into a full array. Stale bytes in an unused slot are outside the logical sequence.

**Check:** Which item leaves a stack first?

1. The most recently pushed item
2. The oldest item

<details><summary>Answer</summary>

The most recently pushed item. LIFO is the defining removal order.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/queues/1). Add || !push(&s, 30) immediately before || !pop(&s, &out) in main’s status check. Predict and run; the third value fits because CAP is 3.

**Extend the example:** Fill all three slots, then call push once more, saving its result. Drain the stack with a loop of pop calls and check the reverse insertion order. After it empties, set out to 99 and call pop once more. Check that both rejected operations report false and preserve the documented state.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: queues (included in the explanation above) — Check FIFO behavior separately from implementation and capacity policy.
- [Read free(3)](../../manuals/free.3.txt) (included) — Check valid pointer arguments and access after deallocation.

**Optional further reading (internet required):**

- [NIST DADS: queues](https://xlinux.nist.gov/dads/HTML/queue.html)

Native source: `native/examples/queues-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=queues-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 17.2 Circular buffers

A circular queue treats the end of a fixed array as connected to its beginning. A later insertion can reuse slots freed by removal.

head is the physical index of the oldest queued element when count is positive. If room remains, push writes at (head + count) % QCAP. For example, (1 + 3) % 4 is zero. pop rejects an empty queue before reading; otherwise it writes data[head] to a valid caller output, advances head modulo QCAP, and decreases count. The logical sequence uses data[(head + i) % QCAP] for 0 ≤ i < count. The invariant is head < QCAP and count ≤ QCAP; the four-slot arithmetic stays representable. These functions require valid queue state and no concurrent access without synchronization.

### main.c

```c
#include <stdbool.h>
#include <stdio.h>

enum { QCAP = 4 };
typedef struct {
  int data[QCAP];
  size_t head, count;
} Queue;
bool push(Queue *q, int x) {
  if (q->count == QCAP)
    return false;
  q->data[(q->head + q->count) % QCAP] = x;
  ++q->count;
  return true;
}
bool pop(Queue *q, int *out) {
  if (!q->count)
    return false;
  *out = q->data[q->head];
  q->head = (q->head + 1) % QCAP;
  --q->count;
  return true;
}

int main(void) {
  Queue q = {0};
  int x;
  if (!push(&q, 1) || !push(&q, 2) || !pop(&q, &x) ||
      !push(&q, 3) || !push(&q, 4) || !push(&q, 5)) return 1;
  while (pop(&q, &x))
    printf("%d%s", x, q.count ? " " : "");
  puts("");
  return 0;
}
```

**Predict before running:** Which physical slot will the final push reuse?

Output:

```text
2 3 4 5
```

Push 1 and 2 at slots 0 and 1. Pop 1, leaving head=1 and count=1. Push 3 at slot 2, 4 at slot 3 and 5 at slot 0. The physical array is 5, 2, 3, 4, while the FIFO order from head is 2, 3, 4, 5. The program drains that order.

### Follow circular slots

- Line 26. Begin empty. No physical slot belongs to the sequence. (Physical slots 0–3 = —, —, —, —, Head = 0, Count = 0, FIFO order = —)
- Line 13. Push 1. Slot 0 is the next insertion position. (Physical slots 0–3 = 1, —, —, —, Head = 0, Count = 1, FIFO order = 1)
- Line 13. Push 2. The oldest element remains at head 0. (Physical slots 0–3 = 1, 2, —, —, Head = 0, Count = 2, FIFO order = 1, 2)
- Line 21. Pop 1 and finish updating the queue. The head advances to 1 and slot 0 is no longer live. (Physical slots 0–3 = —, 2, —, —, Head = 1, Count = 1, FIFO order = 2)
- Line 13. Push 3. (1 + 1) % 4 gives slot 2. (Physical slots 0–3 = —, 2, 3, —, Head = 1, Count = 2, FIFO order = 2, 3)
- Line 13. Push 4. Slot 3 is the last physical index. (Physical slots 0–3 = —, 2, 3, 4, Head = 1, Count = 3, FIFO order = 2, 3, 4)
- Line 13. Push 5. (1 + 3) % 4 gives slot 0; count becomes four. (Physical slots 0–3 = 5, 2, 3, 4, Head = 1, Count = 4, FIFO order = 2, 3, 4, 5)
- Line 32. Finish printing drained values. All four successful pops preserve FIFO order. (Physical slots 0–3 = —, —, —, —, Head = 1, Count = 0, FIFO order = —)

**Watch for:** A modulo expression does not by itself prevent writing when the queue is full.

**Check:** In the circular queue with an explicit count field, what distinguishes full from empty?

1. The contents of the first array cell
2. The count field

<details><summary>Answer</summary>

The count field. The computed insertion index equals head in both full and empty states. count distinguishes them.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/queues/2). Change push(&q, 5) to push(&q, 9). Predict the overwritten physical slot and drained order, then run.

**Extend the example:** Before the draining loop, print head and count and all four data slots. At that point every slot contains a live value. Compare physical array order with FIFO order.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: queues (included in the explanation above) — Check FIFO behavior separately from implementation and capacity policy.

**Optional further reading (internet required):**

- [NIST DADS: queues](https://xlinux.nist.gov/dads/HTML/queue.html)

**Use the documentation (optional):** Does FIFO behavior specify what a bounded queue should do when it is full?

<details><summary>Compare your answer</summary>

No. FIFO describes removal order. A bounded implementation must separately specify rejection, blocking, growth, or another explicit capacity policy.

</details>

Native source: `native/examples/queues-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=queues-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 17.3 Bounded queue rejection

A bounded queue can reject a push at capacity and a pop when empty. These failures preserve the operation’s promised state.

Capacity is four. An extra push returns false before writing or changing any queue field. An empty pop returns false before writing to the caller’s output. A growable ring is a separate design: allocate more storage, copy live values in FIFO order, then change the owner, capacity and head only after success. The example uses a fixed array. A concurrent service may reject or delay producers when full as a form of backpressure.

### main.c

```c
#include <stdbool.h>
#include <stdio.h>

enum { QCAP = 4 };
typedef struct {
  int data[QCAP];
  size_t head, count;
} Queue;
bool push(Queue *q, int x) {
  if (q->count == QCAP)
    return false;
  q->data[(q->head + q->count) % QCAP] = x;
  ++q->count;
  return true;
}
bool pop(Queue *q, int *out) {
  if (!q->count)
    return false;
  *out = q->data[q->head];
  q->head = (q->head + 1) % QCAP;
  --q->count;
  return true;
}

int main(void) {
  Queue q = {0};
  int x = 99;
  bool empty = pop(&q, &x);
  for (int i = 0; i < 4; ++i)
    push(&q, i);
  bool final_push_ok = push(&q, 8);
  printf("empty_ok=%d output=%d final_push_ok=%d count=%zu\n", empty, x, final_push_ok,
         q.count);
  while (pop(&q, &x))
    printf("%d%s", x, q.count ? " " : "");
  puts("");
  return 0;
}
```

**Predict before running:** Which values will remain if the fifth push is rejected?

Output:

```text
empty_ok=0 output=99 final_push_ok=0 count=4
0 1 2 3
```

x starts at 99. The empty pop leaves x unchanged. Four pushes fill the queue with 0 through 3. The final push of 8 is rejected. The program then drains the queue, proving the retained values and their order for this fixture.

**Watch for:** Silently overwriting the oldest item changes a reliable work queue into a lossy buffer.

**Check:** What should a rejected push do to count?

1. Leave it unchanged
2. Increment it and fix it later

<details><summary>Answer</summary>

Leave it unchanged. The capacity invariant must remain true when the operation returns.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/queues/3). Change i < 4 to i < 3 in the fill loop. Predict all status fields and drained values, then run. Explain why the final push now succeeds.

**Extend the example:** After draining, set x to 42 and print the empty-pop result and x in separate statements. Verify the output value remains unchanged.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: queues (included in the explanation above) — Check FIFO behavior separately from implementation and capacity policy.

**Optional further reading (internet required):**

- [NIST DADS: queues](https://xlinux.nist.gov/dads/HTML/queue.html)

Native source: `native/examples/queues-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=queues-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 17.4 Bracket matching

Bracket matching uses a stack because the most recent unmatched opening bracket must close first.

Push ( or [ when encountered in a valid terminated string. On ) or ], ensure the stack is nonempty before removing its most recent opener, then check the matching type. Reject unmatched closes, crossed types or leftover openers. Capacity is 32 simultaneously unmatched openers. Reject another opener when full. All other characters, including braces, are ignored; no C string or comment handling is performed.

### main.c

```c
#include <stdbool.h>
#include <stdio.h>

bool balanced(const char *s) {
  char stack[32];
  size_t n = 0;
  for (; *s; ++s) {
    if (*s == '(' || *s == '[') {
      if (n == sizeof stack)
        return false;
      stack[n++] = *s;
    } else if (*s == ')' || *s == ']') {
      if (!n)
        return false;
      char open = stack[--n];
      if ((*s == ')' && open != '(') || (*s == ']' && open != '['))
        return false;
    }
  }
  return n == 0;
}

int main(void) {
  printf("balanced=%d crossed=%d\n", balanced("([])"), balanced("([)]"));
  return 0;
}
```

**Predict before running:** In ([)], which opening bracket is waiting when ) arrives?

Output:

```text
balanced=1 crossed=0
```

For ([]), push ( then [, pop [ on ], and pop ( on ). The stack is empty at the end. For ([)], push ( and [, then the first ) fails because the top of the stack is [. Equal totals of each bracket type are insufficient.

### Follow the first mismatched close

- Line 6. Start empty. No opener has been scanned. (Byte = —, Stack before next byte = —, Count = 0, Status = —)
- Line 11. Read ( and push it. One opener is waiting. (Byte = (, Stack before next byte = (, Count = 1, Status = —)
- Line 11. Read [ and push it. The newer opener is now on top. (Byte = [, Stack before next byte = ( [, Count = 2, Status = —)
- Line 15. Read ) and pop [. The popped opener must match the current close. (Byte = ), Stack before next byte = (, Count = 1, Status = open=[)
- Line 16. Reject the mismatched type. A closing parenthesis requires a matching opening parenthesis. (Byte = ), Stack before next byte = (, Count = 1, Status = false)

**Watch for:** Counting opens and closes without their order cannot validate nesting.

**Check:** Why does ([)] fail?

1. It contains too many brackets
2. The first close does not match the most recent open

<details><summary>Answer</summary>

The first close does not match the most recent open. The top is [ when ) arrives.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/queues/4). Replace the second argument string ([)] with [()]. Predict the stack after each byte and run. Rename crossed= to second= because the second example is now balanced.

**Extend the example:** Try the empty string, a lone ], a lone (, and two strings containing 32 or 33 nested pairs. The former nested sequence fits and the latter is rejected. Compare strings containing letters or braces to confirm which characters the function ignores.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: stacks (included in the explanation above) — Check LIFO behavior and how it differs from a FIFO queue.

**Optional further reading (internet required):**

- [NIST DADS: stacks](https://xlinux.nist.gov/dads/HTML/stack.html)

Native source: `native/examples/queues-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=queues-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 17.5 Expression evaluation

Postfix notation places an operator after its operands: 8 3 - means eight minus three. A stack remembers values until their operator arrives.

Scan a terminated string. Ignore literal spaces; each digit is a separate operand, so 12 represents 1 and 2, not twelve. For an operator, check that at least two operands are present, pop right first and left second, and call apply. The helper accepts + and - and checks signed arithmetic bounds before computing a result. A bounded stack can still encounter unrepresentable arithmetic. A successful expression ends with exactly one value, and only then writes to a valid output pointer. Rejected expressions preserve the output. The integer-range lessons explain the guard formulas in more detail.

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stdio.h>

bool apply(char op, int left, int right, int *out) {
  if (op == '+') {
    if ((right > 0 && left > INT_MAX - right) ||
        (right < 0 && left < INT_MIN - right)) return false;
    *out = left + right;
  } else if (op == '-') {
    if ((right > 0 && left < INT_MIN + right) ||
        (right < 0 && left > INT_MAX + right)) return false;
    *out = left - right;
  } else return false;
  return true;
}

bool evaluate(const char *s, int *out) {
  int stack[32];
  size_t n = 0;
  for (; *s; ++s) {
    if (*s == ' ') continue;
    if (*s >= '0' && *s <= '9') {
      if (n == 32) return false;
      stack[n++] = *s - '0';
    } else {
      if (n < 2) return false;
      int right = stack[--n];
      int left = stack[--n];
      int result;
      if (!apply(*s, left, right, &result)) return false;
      stack[n++] = result;
    }
  }
  if (n != 1) return false;
  *out = stack[0];
  return true;
}

int main(void) {
  int value = 99;
  bool ok = evaluate("8 3 - 2 +", &value);
  if (ok) printf("ok=1 result=%d\n", value);
  else printf("ok=0 output_unchanged=%d\n", value == 99);
  return 0;
}
```

**Predict before running:** What number remains after the second operator if it is subtraction?

Output:

```text
ok=1 result=7
```

For 8 3 - 2 +, push 8 and 3. Pop right=3 and left=8, then push 5. Push 2, pop right=2 and left=5, then push 7. Exactly one value remains, so evaluate writes 7 and main prints the successful result.

### Follow the postfix stack

- Line 25. Push 8. The first digit supplies a value. (Token = 8, Live stack = 8, Operation = —)
- Line 25. Push 3. The values await an operator. (Token = 3, Live stack = 8, 3, Operation = —)
- Line 28. Pop right=3. Subtraction must preserve operand order. (Token = -, Live stack = 8, Operation = right=3)
- Line 29. Pop left=8. The second pop supplies the left operand. (Token = -, Live stack = —, Operation = left=8)
- Line 32. Push 8 − 3 = 5. apply accepted the arithmetic. (Token = -, Live stack = 5, Operation = 8 − 3 = 5)
- Line 25. Push 2. Two operands await the next operator. (Token = 2, Live stack = 5, 2, Operation = —)
- Line 32. Pop right=2 and left=5, then push 7. The addition fits the integer range. (Token = +, Live stack = 7, Operation = 5 + 2 = 7)
- Line 36. Write the single surviving result. The expression is valid. (Token = —, Live stack = 7, Operation = result=7)
- Line 43. Print 7. Only a successful result is printed. (Token = —, Live stack = 7, Operation = result=7)

**Watch for:** This bounded recognizer accepts only single decimal digits, the explicit operators and literal spaces. Missing operands, excess operands, oversized intermediate results and unsupported bytes all cause rejection.

**Check:** When evaluate applies a binary operator to postfix operands, which operand does it pop first?

1. The right operand
2. The left operand

<details><summary>Answer</summary>

The right operand. The left operand was pushed earlier and lies below the right.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/queues/5). Change the final + in the expression to -. Predict the stack at each operator and run. The final subtraction uses 5 as its left operand.

**Extend the example:** Try "8 +", "2 3", "8 3 *", the empty string and a string of 33 digits. Check that each rejects without changing value. The sentinel 99 is compared only to demonstrate output preservation; successful values are printed separately.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: stacks (included in the explanation above) — Check LIFO behavior and how it differs from a FIFO queue.

**Optional further reading (internet required):**

- [NIST DADS: stacks](https://xlinux.nist.gov/dads/HTML/stack.html)

Native source: `native/examples/queues-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=queues-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

First try the independent graded transfer task on unfamiliar data, then keep extending your original workshop. Output checks and your explicit practice mark remain separate.

### Move one item between bounded rings

Edit `native/exercises/queue-move.c`, then run:

```sh
make exercise EXERCISE=queue-move
```

## Build it yourself

Verify a circular queue and a postfix evaluator.

1. This editor shares your saved draft of Circular buffers (lesson 2). If you previously edited Expression evaluation (lesson 5), that draft remains available in lesson 5. Check the queue’s successful and rejected operations. Fill it, reject one extra value, drain in FIFO order, then repeat after a pop and wraparound.
2. In the separate expression-evaluation lesson, use its checked evaluate and apply functions. Test invalid strings and a rejected arithmetic operation. Save a sentinel in the output and verify rejection preserves it.
3. For a successful expression, compare the result with a hand calculation. For a queue, compare the entire drained sequence and check head and count at each operation.

### Check your work

- Both full and empty rejections preserve documented state and output. Wrapped physical slots still drain in insertion order.
- The expression 8 3 - 2 + evaluates to 7. Changing + to - yields 3. Rejected expressions preserve the caller’s sentinel.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=queues-2
```

Chapter workspace command: `make chapter CHAPTER=queues`.

Generated from dist/part4.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/queues
