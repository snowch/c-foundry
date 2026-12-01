# Chapter 3: Decisions and repetition

Part 1: Learn the language. Teaching baseline: C17.

Choose which statements run and repeat work with loops. Combine decisions and repetition in the practice by writing a guessing game with a bounded input contract. Compare actual control flow with a deliberately simplified model of prediction.

## Outcomes

- Trace branch conditions and short-circuit guards.
- Explain loop initialization, condition, update, break, and continue.
- Handle successful conversion, invalid input, and EOF in the supplied scaffold.

## 3.1 if, else, and switch

A decision chooses which statements run. In a numeric condition, zero is false and a nonzero value is true. A comparison can make the rule explicit. A repeated condition has a sequence of true and false results; compare branch prediction after running this example.

`if` runs its body when the condition is true. `else` runs the alternative when it is false. Put braces around both bodies. `switch` chooses a starting case by matching an integer value. `break` exits the switch. `default` handles values that match no case. [Compare a model of branch prediction](https://snowch.github.io/c-foundry/#/architecture/predictor) after running the original C example.

### main.c

```c
#include <stdio.h>

int main(void) {
    int score = 72;
    if (score >= 50) {
        puts("pass");
    } else {
        puts("retry");
    }
    int command = 2;
    switch (command) {
        case 1: puts("start"); break;
        case 2: puts("stop"); break;
        default: puts("unknown"); break;
    }
    return 0;
}
```

**Predict before running:** Which branch prints the first line, and which case prints the second?

Output:

```text
pass
stop
```

72 >= 50 is true, so the first branch calls puts, which writes pass followed by a newline. The switch selects case 2 and prints stop. Its break leaves the switch. A single switch can enter one case and continue to the next when execution reaches its label without a break.

### Follow the if and the switch

- Line 5. The test 72 >= 50 is true. The condition selects the if body.
- Line 6. puts writes pass and a newline. Only the selected if body runs.
- Line 11. Read command, which holds 2. The switch matches that value to case 2.
- Line 13. Case 2 prints stop and reaches break. break leaves this switch before default.

**Watch for:** A single = assigns. Use == to compare for equality. Without break, execution can continue into the next switch case even when that label does not match. That is called fallthrough.

**Check:** For if (score >= 50), which branch runs when score is exactly 50?

1. pass
2. retry

<details><summary>Answer</summary>

pass. The >= comparison includes equality. Boundary values belong in your tests.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/control-flow/1). In main.c, change score from 72 to 49. Predict the first line, then choose Run code. Leave score at 49 and change command from 2 to 9. Predict the second line and run again. Name the branch and case label that produced each line.

**Extend the example:** Keep command at 2 and run the example with score set to 49, then 50, then 51. Predict the first line for each score before running. Identify the boundary where the result changes.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: evaluation order (included in the explanation above) — Distinguish sequencing rules from operator precedence.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: evaluation order](https://en.cppreference.com/w/c/language/eval_order.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

Native source: `native/examples/control-flow-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=control-flow-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 3.2 Logical expressions and short-circuit evaluation

Combine two conditions with && when both must be true, or || when either can be true. Use ! to reverse a truth value. These operators can skip a later expression when the first result is enough. Short-circuit evaluation is an actual C rule, not a prediction that changes which expression is required.

C evaluates the left operand of && first. Only a true left operand leads to the right operand. For ||, only a false left operand leads to the right operand. Write `x > 0 && x < 10` for an open range. C groups `0 < x < 10` as `(0 < x) < 10`, comparing the first comparison’s result, 0 or 1, with 10.

### main.c

```c
#include <stdio.h>

int main(void) {
    int divisor = 0;
    int numerator = 10;
    if (divisor != 0 && numerator / divisor > 2) {
        puts("large quotient");
    } else {
        puts("not evaluated or too small");
    }
    return 0;
}
```

**Predict before running:** Does division run when divisor is zero? Which message will Console show?

Output:

```text
not evaluated or too small
```

In the starter, the left comparison is false and && skips the division. With divisor 5, the left comparison is true and the quotient is 2, so the else body still runs. The same Console message can come from different evaluation paths. Keep the nonzero check on the left. Reversing these operands would let division by zero happen.

**Modeled paths for numerator = 10**

| divisor | Division | Console |
| --- | --- | --- |
| 0 | Skipped | not evaluated or too small |
| 2 | Evaluated, quotient 5 | large quotient |
| 5 | Evaluated, quotient 2 | not evaluated or too small |

### A guard can prevent an invalid operation

&& evaluates its right operand only if its left operand is true.

For divisor != 0 && numerator / divisor > 2, first test the divisor. If it is zero, the whole expression is false and the division is not evaluated. If it is nonzero, the division expression is evaluated next, so it must also be valid for those operand values.

This guard addresses division by zero. Signed INT_MIN / -1 also needs its own range check.

**Watch for:** The bitwise operators & and | do not provide the same short-circuit rule. They have useful roles in bit manipulation, but should not replace && and || in these guards.

**Check:** In divisor != 0 && numerator / divisor > 2, is the division evaluated when divisor is zero?

1. Yes
2. No

<details><summary>Answer</summary>

No. The false left operand of && skips its right operand.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/control-flow/2). Run the unchanged main.c with divisor = 0. Change divisor to 2, predict whether division runs and whether its result exceeds 2, then run. Repeat with divisor 5. For each attempt record the left comparison, whether division ran, any quotient, and the Console line.

**Extend the example:** Restore the starter. Replace the condition with divisor == 0 || numerator / divisor > 2. Predict whether division runs with divisor 0, then choose Run code. Explain why the branch now prints large quotient even though the division was skipped.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: evaluation order (included in the explanation above) — Distinguish sequencing rules from operator precedence.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: evaluation order](https://en.cppreference.com/w/c/language/eval_order.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

**Use the documentation (optional):** Does && evaluate its right operand when the left operand is zero? How does that help guard a division?

<details><summary>Compare your answer</summary>

It does not: && short-circuits after a false left operand. Put the nonzero-divisor check on the left before evaluating the division on the right.

</details>

Native source: `native/examples/control-flow-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=control-flow-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 3.3 for and while loops

A loop repeats work while a condition permits it. Identify the initial state, continuation condition, update, and body before reasoning about its output. A repeated decision produces a sequence of outcomes. Compare one-bit versus two-bit prediction; the C loop and compiler listing remain distinct from that model.

A `for` loop initializes once, tests its condition, then runs the body and update when the condition is true. It tests again after each update. A `while` loop also tests before its body. Its update is usually in the body. A `do`–`while` loop tests after its body, so it runs at least once. Trace the condition and updates to see why a loop stops. [Compare one-bit and two-bit prediction](https://snowch.github.io/c-foundry/#/architecture/predictor) after running the original C example.

### main.c

```c
#include <stdio.h>

int main(void) {
    for (int i = 0; i < 3; i++) {
        printf("%d\n", i);
    }
    int remaining = 2;
    while (remaining > 0) {
        remaining--;
    }
    printf("remaining=%d\n", remaining);
    return 0;
}
```

**Predict before running:** Which values reach printf, and what is remaining at the end?

Output:

```text
0
1
2
remaining=0
```

The for body sees i equal to 0, 1, and 2. After the update makes it 3, the condition is false. The while loop subtracts one twice and stops at zero. Neither loop executes its body after its condition has become false. This is why < n and <= n often differ by one iteration.

### Follow each loop to its stopping test

- Line 5. Print 0 on the first iteration. The test i < 3 is true with i equal to 0. (i in the for loop = 0, remaining = —)
- Line 5. Print 1 on the second iteration. The update increased i by one and the test is still true. (i in the for loop = 1, remaining = —)
- Line 5. Print 2 on the third iteration. The update and test allow one more trip through the body. (i in the for loop = 2, remaining = —)
- Line 4. The test fails with i equal to 3. A false condition ends the for loop before its body runs again. (i in the for loop = 3, remaining = —)
- Line 9. Subtract one from remaining, leaving 1. The while test accepted its initial value of 2. (i in the for loop = —, remaining = 1)
- Line 9. Subtract one again, leaving 0. remaining was still positive at the second test. (i in the for loop = —, remaining = 0)
- Line 11. Print remaining=0 after the while loop. The next while test fails when remaining holds 0. (i in the for loop = —, remaining = 0)

**Watch for:** An empty body caused by a stray semicolon, or an update that never approaches the stopping condition, can create an unintended loop. The Stop button is available if an experiment fails to terminate.

**Check:** In the original printing loop, for (int i = 0; i < 3; i++), how many times does the body run?

1. 2
2. 3
3. 4

<details><summary>Answer</summary>

3. The printing loop runs for i = 0, 1 and 2. It stops when i becomes 3 and i < 3 is false.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/control-flow/3). In main.c, replace the entire while (remaining > 0) block with for (; remaining > 0; remaining--) { }. The first clause is empty because remaining already holds 2. The last clause subtracts one after each empty body. Predict the final remaining= line, then choose Run code and compare with the starter.

**Extend the example:** Restore the starter. Set remaining to 0 and replace its while block with do { remaining--; } while (remaining > 0);. Predict remaining= and run. Explain why the body can run with an initially false condition.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: statements (included in the explanation above) — Compare selection, iteration, and jump statements and the control flow each permits.

**Optional further reading (internet required):**

- [C reference: statements](https://en.cppreference.com/w/c/language/statements.html)

Native source: `native/examples/control-flow-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=control-flow-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 3.4 break and continue

break ends a loop early. continue skips the rest of the current iteration. Follow the loop to see which numbers print and where it stops. An early exit or skipped iteration changes the sequence of work. The linked predictor model treats a single repeated decision without early exits, not all control flow in this example.

break leaves the nearest enclosing loop or switch. continue skips the rest of the current loop iteration. In a for loop, continue proceeds to the update expression and then tests the condition again. In a while loop, it returns directly to the condition, so a necessary update below continue would be skipped. Trace these paths separately when debugging.

### main.c

```c
#include <stdio.h>

int main(void) {
    for (int i = 0; i < 7; i++) {
        if (i == 2) continue;
        if (i == 5) break;
        printf("%d\n", i);
    }
    return 0;
}
```

**Predict before running:** Which visited i values print? Which value skips a print, and which stops the loop?

Output:

```text
0
1
3
4
```

The loop prints 0 and 1. When i is 2, continue skips printf and goes to the for update. The loop prints 3 and 4. With i equal to 5, break leaves the loop before printing or updating. The loop never reaches 6. If a switch is nested in a loop, a break in that switch leaves the switch.

### Continue and break take different paths

Which values reach printf in the supplied for loop?

The loop prints 0 and 1. At i equal to 2, continue skips the remaining body and proceeds to the for loop update and next condition test. It then prints 3 and 4. At i equal to 5, break exits the loop without the for update. The output is 0, 1, 3, 4, one per line.

Printed output: 0, 1, 3, 4. continue proceeds to the for-loop update and condition; break leaves the loop without that update.

**Watch for:** Always ask which construct is nearest. Also, a continue can bypass cleanup or other work later in a loop body; resource handling becomes important when allocations and files are introduced.

**Check:** In the original loop, which i value triggers break and ends the loop early?

1. 2
2. 5
3. 7

<details><summary>Answer</summary>

5. 2 skips one iteration; 5 triggers break and ends the loop.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/control-flow/4). In main.c, change if (i == 5) break; to if (i == 4) break;. Predict every output line before choosing Run code. Compare the new Console lines with the starter. Why do both versions skip 2, and why does the changed version also leave out 4?

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: statements (included in the explanation above) — Compare selection, iteration, and jump statements and the control flow each permits.

**Optional further reading (internet required):**

- [C reference: statements](https://en.cppreference.com/w/c/language/statements.html)

Native source: `native/examples/control-flow-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=control-flow-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 3.5 Number guessing and input validation

This starter classifies one guess. It checks that the input is an integer from 1 through 10, then reports success or asks for another try. In the practice, a loop reads more guesses and tells the player to guess higher or lower. Validate each guess and follow the actual chosen path; a machine prediction never changes the required C result.

The Input panel supplies text before Run code starts. `scanf("%d", &guess)` returns 1 when it stores an integer, 0 for a nonmatching token, or EOF if reading fails before the first conversion. The ampersand gives scanf the address where it should write. Part 2 explains addresses. Supply numeric tokens between −1000 and 1000. The game accepts guesses between 1 and 10. Later lessons show how to parse numbers of unknown size safely.

### main.c

```c
#include <stdio.h>

int main(void) {
    int guess;
    int result = scanf("%d", &guess);
    if (result != 1) {
        puts("invalid input");
    } else if (guess < 1 || guess > 10) {
        puts("out of range");
    } else if (guess == 7) {
        puts("correct");
    } else {
        puts("try again");
    }
    return 0;
}
```

**Predict before running:** What will happen with 7 in Input? What if the Input box is empty?

Input: `7`

Output:

```text
correct
```

With the sample input 7, scanf returns 1, the range check passes, and the equality branch prints correct. This starter prints invalid input for both a nonmatching token and empty Input. The chapter practice handles EOF separately. Check the conversion result before reading guess.

**Watch for:** A successful scanf conversion can leave trailing characters unread. For example, it can read 7 from 7x and leave the x. Use only the stated input bounds here. [Part 7 shows checked text parsing](https://snowch.github.io/c-foundry/#/chapter/portable-c/8).

**Check:** If scanf returns 0, is it valid to use guess as though a number was read?

1. Yes
2. No

<details><summary>Answer</summary>

No. No assignment was made by that failed conversion. Handle the failure before using the destination.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/control-flow/5). Open Input. Replace 7 with 11 and predict the result before choosing Run code. Repeat with abc, empty Input and 5. For each attempt record whether scanf assigned guess, whether the range check was reached and passed, and the Console message. Then open the chapter practice to add repetition and higher or lower feedback.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: evaluation order (included in the explanation above) — Distinguish sequencing rules from operator precedence.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: evaluation order](https://en.cppreference.com/w/c/language/eval_order.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

Native source: `native/examples/control-flow-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=control-flow-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

The final example classifies one guess. The graded practice reads more guesses and handles EOF separately from an invalid token.

### Build a guessing game

Edit `native/exercises/guess.c`, then run:

```sh
make exercise EXERCISE=guess
```

Chapter workspace command: `make chapter CHAPTER=control-flow`.

Generated from dist/part1.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/control-flow
