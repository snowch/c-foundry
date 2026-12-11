# Chapter 1: Your first C program

Part 1: Learn the language. Teaching baseline: C17.

Write and run your first C program. Learn how to change its output, fix a compiler error and look up a function in the documentation.

## Outcomes

- Describe how Run code turns C source into a running program.
- Write a valid main and format a short output message.
- Use the first compiler error to repair a missing semicolon and optionally export your source file.
- Find a function reference, read its declaration, library and behavior, and verify a documented result with a small program.

## 1.1 Run your first C program

The editor contains a complete C program in a file named main.c. What will appear in Console when you run it?

<strong>Run code</strong> builds and runs the program for you. If a first-run prompt appears, choose <strong>Continue run</strong>.

Code is what you write in the editor. Output is what the program writes when it runs. Find the greeting in <strong>Console</strong> after the first run.

### main.c

```c
#include <stdio.h>

int main(void) {
    printf("Hello, C!\n");
    return 0;
}
```

**Predict before running:** What greeting will appear in Console?

Output:

```text
Hello, C!
```

`stdio.h` is a header that declares `printf`. A declaration tells the compiler how a function can be called. The call to `printf` writes the greeting and then a newline. The final statement, `return 0;`, reports successful completion to the runner.

**Watch for:** If the build fails, the new program never starts. A runtime error occurs after a successful build. Read the diagnostic in Console to see which happened.

**Check:** You change Hello, C! to Hi! and accidentally delete the closing quotation mark. What happens when you choose Run code?

1. Console shows Hi!
2. The build fails, so the edited program never runs

<details><summary>Answer</summary>

The build fails, so the edited program never runs. Without the closing quotation mark the source is not valid C. The build stops with a diagnostic in Console, and the edited program never starts.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/first-program/1). In main.c, change Hello, C! inside the quotes to Hello, Ada!. Keep the quotes and the \n that starts a new line.
Predict the new greeting, then choose Run code.
Find the greeting in Console. Which part of the source controls it?

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: compilation stages (included in the explanation above) — Compare preprocessing, compilation, assembly, and linking; inspect -E, -S, and -c.
- Course notes: WebAssembly concepts (included in the explanation above) — Distinguish source code, a Wasm module, and the host/runtime that supplies its environment.

**Optional further reading (internet required):**

- [GCC manual: compilation stages](https://gcc.gnu.org/onlinedocs/gcc/Overall-Options.html)
- [WebAssembly concepts](https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts)

Native source: `native/examples/first-program-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=first-program-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 1.2 main, statements, comments, and return values

Your code starts in main in the programs you run here. How does changing the order of two calls change the output?

`int main(void)` defines a function, a named group of instructions. Here `main` takes no arguments and returns an integer status. The braces surround its body. A call such as `printf(...);` is a statement, an instruction that ends with a semicolon in this case. A `//` comment extends to the end of the line. A `/* ... */` comment can span several lines and ends at `*/`. Comments explain the code to a reader. [Chapter 4 explains functions and return values in more depth](https://snowch.github.io/c-foundry/#/chapter/functions).

### main.c

```c
#include <stdio.h>

int main(void) {
    // Print two messages, in order.
    printf("First\n");
    printf("Second\n");
    return 0;
}
```

**Predict before running:** Which two lines will Console show, and will returning zero add a line?

Output:

```text
First
Second
```

The first printf completes before the second call is reached. Each string contains a newline, so the two calls produce two lines. Returning 0 tells the environment that the program completed successfully. It is a status, not a request to print the number zero.

**Watch for:** Braces group statements. Many statements end in a semicolon. A missing semicolon can cause an error on the following line. [Lesson 4 shows how to find and fix that error](https://snowch.github.io/c-foundry/#/chapter/first-program/4).

**Check:** A program has three printf calls that print A, B and C on separate lines. You put // at the start of the line that prints B. What does Console show?

1. A, B and C on three lines
2. A and C on two lines
3. Only A

<details><summary>Answer</summary>

A and C on two lines. // makes the rest of its line a comment, so the second call is not part of the program. The other two calls run in order.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/first-program/2). In main.c, move the whole line that prints Second, including its semicolon, above the line that prints First.
Predict the two Console lines, then choose Run code.
Compare Console with your prediction. Did return 0 add a third line?

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: main (included in the explanation above) — Check the supported forms of main and what returning a status means.
- Course notes: functions (included in the explanation above) — Read declarations, parameter types, and the rules for calling functions.

**Optional further reading (internet required):**

- [C reference: main](https://en.cppreference.com/w/c/language/main_function.html)
- [C reference: functions](https://en.cppreference.com/w/c/language/functions.html)

Native source: `native/examples/first-program-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=first-program-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 1.3 Printing with printf

How can one printf call print a number and another print a percent sign? Both write to standard output, the program’s normal output stream shown in Console.

A string literal is text enclosed in double quotes. Inside those quotes, escapes such as `\n` (newline), `\t` (tab), `\\` (backslash) and `\"` (double quote) represent individual characters.

### main.c

```c
#include <stdio.h>

int main(void) {
    printf("Count: %d\n", 3);
    printf("Progress: 100%%\n");
    return 0;
}
```

Output:

```text
Count: 3
Progress: 100%
```

The first argument to `printf` is the format string. Its ordinary text is copied to the output. In the first call, `%d` uses the `int` argument `3` and prints its decimal digits. In the second call, `%%` writes one percent sign without using an additional argument. Both calls specify a newline with `\n`. [Chapter 2 introduces more types and formats](https://snowch.github.io/c-foundry/#/chapter/values/1). The extension uses [puts(3)](https://snowch.github.io/c-foundry/#/manual/puts.3), which prints one string and then a newline.

**Watch for:** Write `\n` with a backslash. Keep the type of each argument consistent with the format. The C standard does not define what happens when a conversion argument has the wrong type. Later, when printing text from a user, use a fixed format such as `printf("%s", text)` so percent signs in that text are printed as data.

**Check:** What does printf("%d%%", 25) print?

1. 25%
2. 25%%
3. %d%

<details><summary>Answer</summary>

25%. The %d consumes 25; %% contributes one literal percent sign.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/first-program/3). In main.c, change 3 to 7 in the first call and 100%% to 75%% in the second format string.
Predict both Console lines, then choose Run code.
Compare both lines with your prediction. How many arguments after the format string does each call use?

**Extend the example:** Add a third line by writing one more printf call before return 0. Use an integer argument for 2 and print exactly Ready: 2%. Choose Run code and check the third line in Console. Restore the starter, then open the included puts(3) manual page and read SYNOPSIS and DESCRIPTION. Replace the entire second call with puts("Progress: 100%%");. Predict both lines, including the number of percent signs and the newline that puts adds. Run code. Then change only 100%% to 75% in puts, predict the new second line and run again. Read RETURN VALUE: puts reports a nonnegative result on success; it does not promise the count returned by printf.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.

**Use the documentation (optional):** What does printf return on success, and how many characters does printf("Hi!\n") report?

<details><summary>Compare your answer</summary>

On success printf returns the number of characters transmitted, excluding the terminating null byte. H, i, !, and the newline make four. A negative result reports an output or encoding error.

</details>

Native source: `native/examples/first-program-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=first-program-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 1.4 Reading compiler errors

A diagnostic is a message from the build tools about your code. When a build fails, read the first error, find the source location it reports and make one small correction.

The starter is valid. Removing the semicolon after `printf("Hello\n")` makes the statement incomplete. A compiler might point at the missing semicolon or at the next line, where it discovers the statement is unfinished. Fix the first error first: later errors are often caused by it.

### main.c

```c
#include <stdio.h>

int main(void) {
    printf("Hello\n");
    return 0;
}
```

Output:

```text
Hello
```

The original program prints `Hello`. After removing the semicolon, open <strong>Compiler and execution messages</strong> in Console if it is collapsed. Find the file, line and column near the first error. The exact wording and location can vary with the compiler. After this failure, Console keeps any previous successful output and labels it as earlier output.

**Watch for:** Do not change a large number of lines to silence a list of errors. A small edit-and-recompile cycle makes it easier to connect a cause with its effect.

**Check:** The compiler points at return, but the preceding printf has no semicolon. What should you inspect first?

1. The preceding printf statement
2. The value returned from main
3. The closing brace of main

<details><summary>Answer</summary>

The preceding printf statement. Start at the preceding statement. The compiler can discover that a statement is incomplete after the place where the semicolon belongs.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/first-program/4). Choose Run code with the unchanged main.c and find Hello in Console.
Remove only the semicolon after printf("Hello\n").
Predict which line the first error will name, then choose Run code. Find that error in Compiler and execution messages.
Restore the semicolon and run again. Confirm that Console shows Hello.
Optional: to keep a copy of main.c, open Editor tools and choose Export.

**Extend the example:** Remove the semicolon after return 0, then choose Run code. Locate the first error in Compiler and execution messages and repair it. Run again to confirm that Hello appears and the diagnostic clears.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: warning options (included in the explanation above) — Look up a diagnostic option and the conditions it reports.

**Optional further reading (internet required):**

- [GCC manual: warning options](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)

Native source: `native/examples/first-program-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=first-program-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 1.5 How the browser runs C

This page builds your C program into WebAssembly and runs it on your device. Which programs use the text you put in Input?

Open <strong>Input</strong> next to Console to supply text before a run. A program can read that text with a function such as `scanf` or `fgets`. <strong>Console</strong> shows program output and messages from the build and runner.

### Source becomes a runnable program

Preprocessing, compilation, linking, and execution have different jobs.

Start with main.c. Preprocessing expands includes and macros. Compilation translates the resulting C into object code. The linker resolves references between objects and libraries and produces a program. A native operating system or a Wasm runtime executes the result. A successful translation is separate from a successful run.

The target determines whether the final program is native code or a WebAssembly module.

### main.c

```c
#include <stdio.h>

int main(void) {
    printf("This program runs in the browser.\n");
    return 0;
}
```

Output:

```text
This program runs in the browser.
```

This program writes a message with `printf`. It has no call that reads Input, so it prints the same message whether Input is empty or contains text. You can choose <strong>Stop</strong> while a run is active. [Try a program that reads input in Chapter 3](https://snowch.github.io/c-foundry/#/chapter/control-flow/5).

**Watch for:** Text in Input only matters to a program that reads it. This program calls printf but never reads input, so it prints the same message whatever Input contains. Supply input before you choose Run code; the browser runner does not wait for typing during a run.

**Check:** When should you supply input for the current browser runner?

1. Before pressing Run code
2. Only after the program asks in Console

<details><summary>Answer</summary>

Before pressing Run code. The runner passes the Input text at the start. It does not offer an interactive stdin prompt.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/first-program/5). Keep main.c unchanged. Open Input, clear any text and choose Run code.
Open Input again and type sample. Predict whether the output will change, then choose Run code.
Compare the two outputs. Does this program read Input?

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: WebAssembly concepts (included in the explanation above) — Distinguish source code, a Wasm module, and the host/runtime that supplies its environment.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions

**Optional further reading (internet required):**

- [WebAssembly concepts](https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts)
- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/first-program-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=first-program-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 1.6 Finding and reading C documentation

Find an answer in C documentation, turn it into a prediction, and check it with a small program.

A function reference explains its contract. It tells you which header to include, which arguments to pass, what result to expect and how failure is reported. Start with one question. What does `printf` return? C17 is this course’s language baseline. Check the manual’s STANDARDS section before relying on a feature from POSIX or Linux. Use LIBRARY for linkage, SYNOPSIS for the declaration, DESCRIPTION for the behavior and RETURN VALUE for the result. The reading map below gives the remaining sections a purpose.

### Look up the return value

In the lesson, choose Open printf(3) and select RETURN VALUE in Manual section. In Browser Linux, open the same entry with man 3 printf and search for RETURN VALUE. Look up what a successful call returns and how the function reports failure.

```text
man 3 printf
```

### Predict and check

Predict the return value for Hi! followed by a newline, then run the unchanged example and look for count= in the output. Change Hi! to C%%, keeping the newline, and predict the count before running again.

### Read documented failure reasons

In printf(3), use NAME and SYNOPSIS to identify the interface, then RETURN VALUE, ERRORS and STANDARDS. ISO C17 printf returns a negative value on output or encoding error. errno (from &lt;errno.h&gt;) is an error indicator whose meaning depends on the documented call; do not assume every ISO C failure sets it. INT_MAX (from &lt;limits.h&gt;) is the largest representable int. POSIX dprintf uses a file descriptor, and -1 is invalid: a negative result and the invalid-descriptor error symbol EBADF. POSIX EOVERFLOW applies when the mathematical return count exceeds INT_MAX. Follow write(2) for related I/O failure contracts; do not generate enormous output or evaluate an overflowing int expression.

### Check the return value before errno

A successful call may leave or change a previous nonzero errno; its origin cannot be inferred from success. Ignore errno on success and treat the documented failure indicator as decisive; on a POSIX failure whose contract sets errno, save errno before diagnostics or cleanup. Predict the result for dprintf(-1, ...), a mathematically unrepresentable return count, and a successful output of four characters with nonzero errno. Compare EBADF, EOVERFLOW and success respectively.

### Try the separate POSIX program

Read native/demos/manual-errors.c and run the checker in native Linux or Browser Linux. dprintf is not an ISO C17 function or a guaranteed Wasm inline-runner facility. The real success case writes Hi! and a newline (count 4); the demo clears errno only to distinguish a new error from its prior preset value, not as a dprintf requirement, then the invalid descriptor fails with EBADF. The checker makes an isolated edit to the first format C%% followed by a newline (count 3), verifies the same failure symbol and never overwrites your source. Diagnostic wording may vary. Continue with Interfaces and error reporting and Stream errors and EOF later.

```text
python3 tools/check_manual_errors.py --compiler gcc
```

### Look up ATTRIBUTES

In printf(3), find ATTRIBUTES and the row containing printf. Read the Attribute (Thread safety) and Value (MT-Safe locale). A thread is a flow of execution inside a program; the table describes documented Linux/glibc library interface conditions, not universal ISO C17 guarantees. Read the included authored explanation in docs/manual-attributes.md (original attributes(7) is not bundled). Do not change the shared global locale during concurrent locale-dependent calls, or assume that a safe call protects a shared formatting buffer or makes a sequence of calls indivisible. Return to this when you study Threads, Mutexes and Atomic operations in Part 8.

```text
cat docs/manual-attributes.md
```

### Read the rest of the manual

Use NAME to confirm the interface and section number. LIBRARY identifies the C library for printf (libc, -lc); an ordinary Linux C compiler-driver invocation links libc by default. SYNOPSIS names &lt;stdio.h&gt;, the return type and the format argument; the ellipsis allows extra arguments determined by the format. Chapter 4 explains function declarations, and later pointer lessons explain restrict and the other pointer annotations. Do not treat annotations for a newer language or implementation as paste-ready C17.

### Read behavior, boundaries and versions

Use DESCRIPTION and RETURN VALUE for the actual contract, ERRORS and ATTRIBUTES for documented failures and safety conditions, STANDARDS and HISTORY to separate the supported standard from older or extension behavior, and CAVEATS and BUGS to identify limits. The overlapping-buffer example in printf(3) describes undefined behavior; read the warning rather than execute it. EXAMPLES illustrate an interface, while SEE ALSO names related manual entries.

### Transfer the reading method

Select SEE ALSO in the lesson’s printf(3) reader and open its included puts(3) link. Read LIBRARY, SYNOPSIS, DESCRIPTION and RETURN VALUE. Return to Lesson 3; restore the starter and change the second printf call to puts("Progress: 100%%");. Predict the complete lines, then run. Edit the string to 75% and run again. puts adds a newline and treats percent signs as ordinary characters. A successful nonnegative puts result is not a character-count guarantee. Run the independent native checker for the unchanged and both edited outputs.

```text
python3 tools/check_manual_literacy.py --compiler gcc
```

### main.c

```c
#include <stdio.h>

int main(void) {
    int written = printf("Hi!\n");
    printf("count=%d\n", written);
    return 0;
}
```

Output:

```text
Hi!
count=4
```

The original first call writes H, i, ! and a newline. That makes four characters. The string’s terminating zero byte stays in memory. The variable `written` stores the value returned by that call. The second call uses `%d` to display it. Other functions can use different rules for their return values. Look up the contract when you use a new function.

**Watch for:** Do not confuse printf(1), the command-line utility, with printf(3), the C library function. Match format specifiers to argument types, and check whether a documented facility belongs to ISO C, POSIX, or a particular implementation. A reference describing a feature does not establish support in every compiler or runtime.

**Check:** Which command opens the manual for the C library function printf?

1. man 3 printf: C library function
2. man 1 printf: shell command
3. man -k printf: directly opens the C library manual

<details><summary>Answer</summary>

man 3 printf: C library function. Section 3 describes C library functions. Section 1 describes commands. man -k searches available names and descriptions; it does not open the function’s manual.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/first-program/6). In main.c, replace Hi! in the first printf format string with C%%. Leave \n and the quotation marks unchanged. Enter your predicted return value below, then choose Run code. Compare your prediction with count= in Console. If you are unsure, open printf(3) and select DESCRIPTION to check what %% writes.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- Course notes: C function and shell command (included in the explanation above) — Compare the command-line utility with the C library function in section 3.

**Optional further reading (internet required):**

- [Linux manual: printf(1)](https://man7.org/linux/man-pages/man1/printf.1.html)

Native source: `native/examples/first-program-6.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=first-program-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

Edit `native/exercises/hello.c`, then run:

```sh
make exercise EXERCISE=hello
```

Chapter workspace command: `make chapter CHAPTER=first-program`.

Generated from dist/part1.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/first-program
