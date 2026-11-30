# Chapter 5: Arrays and strings

Part 1: Learn the language. Teaching baseline: C17.

Store values in arrays and represent text as a sequence of bytes ending in zero. Stay within the array bounds while you read and count bytes in one bounded ASCII line. Use the actual C manual to choose a formatted-output interface and check whether the result fits.

## Outcomes

- Traverse an array using its element count without stepping outside it.
- Distinguish string length, terminator, and destination capacity.
- Read a bounded ASCII line and count bytes and whitespace-delimited words.
- Read width, precision, length modifiers, return counts and buffer caveats in the formatted-output manual.

## 5.1 Array indexing and bounds

An array stores a fixed number of elements of one type in contiguous storage. Its valid indexes begin at zero and stop one before its element count.

The five ints in values occupy indexes 0 through 4. Index 5 is outside the array. `sizeof values` gives the size of the array in C bytes, and `sizeof values[0]` gives the size of one element. Divide the two sizes to get the number of elements. [Part 2 explains why functions often receive the length separately](https://snowch.github.io/c-foundry/#/chapter/pointers/3). When printing count, use %zu because sizeof and count have type size_t. Open [printf(3), DESCRIPTION](https://snowch.github.io/c-foundry/#/manual/printf.3/DESCRIPTION) and find Length modifier: z matches size_t with an unsigned conversion such as u. Choose a conversion by the argument type, not by the number of digits you expect.

### main.c

```c
#include <stdio.h>

int main(void) {
    int values[] = {1, 2, 3, 4, 5};
    size_t count = sizeof values / sizeof values[0];
    int total = 0;
    for (size_t i = 0; i < count; i++) {
        total += values[i];
    }
    printf("%d\n", total);
    return 0;
}
```

**Predict before running:** Which indexes will the starter visit and what sum will it print?

Output:

```text
15
```

The initializer determines a five-element array. sizeof gives a size in C bytes and returns size_t, an unsigned type for sizes. The loop uses i < count, so it visits each element once and stops when i reaches count. The values in this example sum to 15, which fits in int.

### The five starter values have indexes 0 through 4

The loop stops when its index reaches the element count, 5.

The starter stores 1, 2, 3, 4 and 5 at indexes 0 through 4. The dashed stop marker at index 5 is outside the array. The condition i < count stops the loop before an access at that index.

The dashed marker indicates the boundary. Only the five indexed elements provide storage.

### Follow the indexes and running total

- Line 8. Read values[0] and add 1. Index 0 is inside the array because count is 5. (Index = 0, Value read = 1, Total after the step = 1)
- Line 8. Read values[1] and add 2. The update advanced to the next element. (Index = 1, Value read = 2, Total after the step = 3)
- Line 8. Read values[2] and add 3. The sum now includes three elements. (Index = 2, Value read = 3, Total after the step = 6)
- Line 8. Read values[3] and add 4. The test still accepts this index. (Index = 3, Value read = 4, Total after the step = 10)
- Line 8. Read values[4] and add 5. Index 4 is the last element. (Index = 4, Value read = 5, Total after the step = 15)
- Line 7. Stop when i reaches 5. The condition is false, so the body makes no access at index 5. (Index = 5, Value read = —, Total after the step = 15)
- Line 10. Print the total. All five original values contributed once. (Index = —, Value read = —, Total after the step = 15)

**Watch for:** Reading outside the array has undefined behavior. C gives no guaranteed result for that access. When debugging, inspect the index and the element count without reading past the array.

**Check:** What is the last valid index of an array with five elements?

1. 4
2. 5
3. 6

<details><summary>Answer</summary>

4. The first element is at zero, so the last valid index is count - 1.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/arrays-strings/1). In main.c, replace {1, 2, 3, 4, 5} with {2, 4, 6}. Predict count, the visited indexes and total. Add printf("count=%zu\n", count); immediately before the existing printf. Choose Run code and compare the count and sum in Console. Explain why the loop condition needs no edit.

**Extend the example:** Restore the starter. Before the loop, assign count = 0; and predict the printed total. Run it. Explain how a program can represent an empty collection while the backing array still has space.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

Native source: `native/examples/arrays-strings-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=arrays-strings-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 5.2 Character arrays and zero termination

A C string is a sequence of bytes ending with a zero byte called the null terminator. To use an array as a string, make sure it contains that terminator within its valid storage.

`char word[] = "cat";` creates four char elements. The first three store c, a and t. The fourth stores zero. `strlen(word)` counts bytes before the first zero. `sizeof word` gives the size of the declared array in C bytes. Calling strlen requires a terminated string within valid storage. Read [strlen(3), RETURN VALUE](https://snowch.github.io/c-foundry/#/manual/strlen.3/RETURN_VALUE). It reports length without the terminating zero. The %s conversion also normally expects a terminated string. Precision such as %.2s limits the bytes printed from a valid ASCII string to two, while field width such as %5s sets a minimum display width. Neither changes the array capacity.

### Length is different from storage size

"cat" uses three character positions and one terminating zero.

The array word initialized with the string cat has four elements. Indices 0, 1, and 2 contain c, a, and t. Index 3 contains the terminating zero byte. strlen(word) is 3. sizeof word is 4 for this declared char array.

Here sizeof is applied to the actual array, not to a pointer parameter.

### main.c

```c
#include <stdio.h>
#include <string.h>

int main(void) {
    char word[] = "cat";
    printf("length=%zu capacity=%zu\n", strlen(word), sizeof word);
    return 0;
}
```

**Predict before running:** After adapting the starter, which can change first, the string length or the array capacity?

Output:

```text
length=3 capacity=4
```

strlen returns 3 because its count ends before the terminator. sizeof returns 4 because it measures the entire array. %zu prints a size_t result. Replacing one of the existing letters with a zero can shorten the string while the array still has the same capacity.

**Four bytes before and after word[1] becomes NUL**

| Index | Original byte | After the write |
| --- | --- | --- |
| 0 | c | c |
| 1 | a | NUL |
| 2 | t | t |
| 3 | NUL | NUL |

**Watch for:** The literal '\0' is the zero character used as a terminator; '0' is the printable digit character. Confusing them changes the contents and can leave a buffer unterminated.

**Check:** How much room is required to store the string "cat" including its terminator?

1. 3 chars
2. 4 chars

<details><summary>Answer</summary>

4 chars. The three ASCII letters occupy three char elements. The zero terminator needs a fourth.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/arrays-strings/2). In main.c, insert word[1] = '\0'; before printf. Predict the length= and capacity= fields, then choose Run code. Which quantity describes bytes before the terminator, and which includes all array storage?

**Extend the example:** Restore the starter and insert word[0] = '\0'; just before printf. Predict length= and capacity=, then run. Explain where the first zero occurs and why the array still has four elements.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

Native source: `native/examples/arrays-strings-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=arrays-strings-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 5.3 Reading lines with fgets

Read text into an array without writing past its end. One fgets call reads a bounded portion of a line. A long line can require another call.

With line’s 32-byte capacity, `fgets` reads at most 31 input bytes. It keeps the newline if it reaches it before the limit and adds a zero terminator after the bytes read on success. It returns `NULL` when input ends before any bytes arrive, or if a read error occurs. Check that result before using the buffer. Part 2 explains the pointer result. Compare [fgets(3), RETURN VALUE](https://snowch.github.io/c-foundry/#/manual/fgets.3/RETURN_VALUE) with [printf(3), RETURN VALUE](https://snowch.github.io/c-foundry/#/manual/printf.3/RETURN_VALUE). fgets returns a pointer or NULL. snprintf instead returns a count or a negative error. Both use a capacity including space for a zero terminator, but the return contracts differ; follow the actual function’s rule.

### main.c

```c
#include <stdio.h>

int main(void) {
    char line[32];
    if (fgets(line, sizeof line, stdin) == NULL) {
        puts("no line");
        return 0;
    }
    printf("Read: %s", line);
    return 0;
}
```

**Predict before running:** Where does the terminator go when the first read fills the available space?

Input: `Ada Lovelace`

Output:

```text
Read: Ada Lovelace
```

Ada Lovelace and its newline occupy 13 input bytes. fgets copies them and appends a zero terminator at index 13. printf displays the string after Read: and relies on that input newline. If fgets returns NULL, the starter prints no line as a message and returns without using the buffer.

### How fgets fills a buffer

The same 32 bytes stay in the same positions. Only their contents change.

The model always shows all 32 indexed bytes of line in fixed positions. Before the call every byte is uninitialized, shown as a question mark rather than an assumed zero. For the original input Ada Lovelace followed by a newline, bytes 0 through 11 contain the text, with SP denoting its space. Byte 12 contains the input newline and byte 13 the zero terminator added by fgets. Bytes 14 through 31 remain uninitialized. Thirteen input bytes plus one terminator occupy fourteen of the thirty-two bytes. The buffer can hold at most 31 input bytes plus the terminator. Shorter input moves the terminator earlier; longer input leaves a suffix unread by this call. The grid wraps for readability; it represents one contiguous array. This is an illustrative model, not a memory dump or an internal execution trace.

SP = space. ? = uninitialized, not a stored character.

**Watch for:** The absence of a newline does not settle whether more text remains. A 31-byte chunk can end just before a newline or at the end of the input. Decide whether to read more, process a chunk, or reject a long line.

**Check:** Can a successful fgets call return only part of a long line?

1. Yes
2. No

<details><summary>Answer</summary>

Yes. The capacity bounds each read. A long logical line can need more than one read.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/arrays-strings/3). Clear Input and choose Run code. Find the no line message in Console. Paste 012345678901234567890123456789012345 into Input. Predict the number of digits the 32-byte buffer can store, then run. Count the digits after Read:. In the model, find the zero terminator’s index and the digits left unread.

**Extend the example:** Compare three Input values using the buffer model after each run. Enter 012345678901234567890123456789 followed by Enter, then add a 0 before the newline, then remove the newline. Check whether the newline was copied, left unread, or absent from Input. The text printed in Console can hide that distinction.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read fgets(3)](../../manuals/fgets.3.txt) (included) — Check the buffer-size argument, newline retention, terminator, and failure result.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

**Use the documentation (optional):** If fgets has room for eight characters including its terminator, how many input characters can it store, and does it retain a newline?

<details><summary>Compare your answer</summary>

At most seven input characters plus the terminating null character. A newline is retained if it is read before the limit. A successful call does not prove the whole logical line fit.

</details>

Native source: `native/examples/arrays-strings-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=arrays-strings-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 5.4 String comparison, copying, and parsing

String functions have different contracts. Compare two terminated strings, write into a bounded destination, or convert numeric text. Read the result of each call before using it.

`strcmp` compares terminated strings by their unsigned byte values. It returns zero for equal contents, a negative value if the first differs with a smaller byte, and a positive value if it differs with a larger byte. The example uses `snprintf` to write into copy and checks its result before reading the buffer. The next call uses `strtol` to convert text to a long. Follow its checks now, then revisit the pointer notation in Part 2. Open [printf(3), SYNOPSIS](https://snowch.github.io/c-foundry/#/manual/printf.3/SYNOPSIS) to identify snprintf in stdio.h, then [DESCRIPTION](https://snowch.github.io/c-foundry/#/manual/printf.3/DESCRIPTION) for Field width, Precision and Length modifier. For a narrow ASCII string, %5.3s prints at most three source bytes and pads to at least five output bytes. A width smaller than the converted field does not truncate it. The l length modifier in %ld matches long, the type returned by strtol. This starter instead prints the checked int conversion with %d. The return value counts the bytes that would have been written without the capacity limit, excluding the zero terminator. For nonzero capacity, a nonnegative result at least as large as capacity means the whole formatted result does not fit. Read [RETURN VALUE](https://snowch.github.io/c-foundry/#/manual/printf.3/RETURN_VALUE) and [CAVEATS](https://snowch.github.io/c-foundry/#/manual/printf.3/CAVEATS).

### main.c

```c
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <errno.h>
#include <limits.h>

int main(void) {
    char copy[8];
    int written = snprintf(copy, sizeof copy, "%s", "Ada");
    if (written < 0 || (size_t)written >= sizeof copy) {
        puts("copy did not fit");
        return 0;
    }
    printf("same=%d copy=%s\n", strcmp(copy, "Ada") == 0, copy);

    char text[] = "42";
    char *end;
    errno = 0;
    long parsed = strtol(text, &end, 10);
    if (errno == ERANGE || end == text || *end != '\0' ||
        parsed < INT_MIN || parsed > INT_MAX) {
        puts("invalid integer");
    } else {
        printf("number=%d\n", (int)parsed);
    }
    return 0;
}
```

**Predict before running:** Should this parser accept a number with a trailing letter? Before the extension, predict what a five-byte field containing at most three bytes of Ada Lovelace needs including the terminator.

Output:

```text
same=1 copy=Ada
number=42
```

Ada uses four bytes including its terminator and fits in copy[8]. The first line reports same=1 and copy=Ada. The numeric conversion resets errno and calls strtol with base 10. ERANGE signals a long-range error. If end equals text, no conversion occurred. If the byte at end is nonzero, text remains. The last comparisons reject a value outside int’s range. This policy accepts leading whitespace and a sign, and rejects trailing text.

**Read the result before using the output**

| Call | Result to check |
| --- | --- |
| strcmp | Zero means equal contents. |
| snprintf | A negative result reports a failure. Otherwise the result counts bytes the call would write, excluding NUL. A count at least as large as capacity signals truncation. |
| strtol | The long result comes with an end position. Check conversion, range and trailing text before casting. |

### A parsed number can stop before the field ends

Which position must end reach before accepting the complete integer field?

Which position must end reach before accepting the complete integer field? Original text: 42: index 0 = 4, index 1 = 2, index 2 = \0. After strtol: parsed=42, end points to index 2.. Accept only after checking conversion occurred, errno is not ERANGE, *end is zero and the value fits int. An edited input such as 42x must be rejected despite its numeric prefix.

Accept only after checking conversion occurred, errno is not ERANGE, *end is zero and the value fits int. An edited input such as 42x must be rejected despite its numeric prefix. Illustration of the supplied example; edits do not update this picture.

**Watch for:** A numeric prefix is only part of the input. The parser rejects 42x because x remains. A bounded copy can still truncate the intended text. Check for a negative snprintf result before treating its return value as a byte count. Do not append by using the destination array as a source argument to snprintf: overlapping source and destination objects make that call undefined. Keep the buffers separate. [BUGS](https://snowch.github.io/c-foundry/#/manual/printf.3/BUGS) explains why unbounded sprintf is a poor choice when output can exceed storage. Use an authored format and pass variable text as a matching %s argument. The later pointer lessons revisit restrict and forwarding a va_list to vsnprintf.

**Check:** What does strcmp(a, b) == 0 mean for two valid strings?

1. They have equal contents
2. They use the same storage address

<details><summary>Answer</summary>

They have equal contents. strcmp compares the bytes in the strings. The two arrays can have equal contents at different addresses.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/arrays-strings/4). In main.c, replace the text initializer "42" with "42x". Predict the line after same= and choose Run code. Find invalid integer. Repeat with "". Identify the guard that rejects each input.

**Extend the example:** Restore the starter. In the snprintf call only, change "Ada" to "1234567". Predict whether the copy fits and run. Change the same string to "12345678" and run again. Explain which count reaches the buffer capacity and why the second version prints copy did not fit. Restore the starter again. Replace the line int written = snprintf(copy, sizeof copy, "%s", "Ada"); with two lines: char format[] = "%5.3s"; and int written = snprintf(copy, sizeof copy, format, "Ada Lovelace");. This format is fixed in the source code, not read from Input. Before the if (written < 0 ... guard, add printf("written=%d capacity=%zu\n", written, sizeof copy);. Predict the count, padding and fit, then run. Change only the format to "%2.3s" and predict whether the smaller width cuts off text. Finally change it to "%8.3s" and predict whether the count reaches capacity. Compare Console after each run and restore the starter. With the starter restored, change printf("number=%d\n", (int)parsed); to printf("number=%ld\n", parsed);. Predict and run, then restore again. The guard still rejects values outside the int range.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- [Read strtol(3)](../../manuals/strtol.3.txt) (included) — Check endptr, accepted syntax, range errors, and full-input validation.
- [Read strcmp(3)](../../manuals/strcmp.3.txt) (included) — Check the meaning of negative, zero, and positive results.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)

Native source: `native/examples/arrays-strings-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=arrays-strings-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 5.5 Text statistics and word counting

The starter counts words in the first input line. The chapter practice also counts bytes. Decide which bytes count and when a new word begins before changing either counter.

The exercise accepts ASCII text without embedded zero bytes, with up to 127 bytes before the first newline. Count every byte before that newline, including spaces and tabs. A word is a consecutive run of non-whitespace bytes. The in_word flag starts false. Whitespace clears it. A non-whitespace byte starts a new word only when the flag is false. Cast each char to unsigned char before calling isspace so negative char values are not passed as arguments. The words counter is int, so its output uses %d. A byte count obtained with sizeof or strlen is size_t and uses %zu. The format is part of the program; text read from Input stays data. See the format argument and conversion descriptions in [printf(3)](https://snowch.github.io/c-foundry/#/manual/printf.3/DESCRIPTION).

### main.c

```c
#include <stdio.h>
#include <stdbool.h>
#include <ctype.h>

int main(void) {
    char line[128];
    int words = 0;
    bool in_word = false;
    if (fgets(line, sizeof line, stdin) != NULL) {
        for (size_t i = 0; line[i] != '\0' && line[i] != '\n'; i++) {
            if (isspace((unsigned char)line[i])) {
                in_word = false;
            } else if (!in_word) {
                words++;
                in_word = true;
            }
        }
    }
    printf("words=%d\n", words);
    return 0;
}
```

**Predict before running:** What changes when spaces repeat between two words?

Input: `C is fun`

Output:

```text
words=3
```

For C is fun, C begins a word and the following space clears in_word. The i begins another word. The s stays in that word. The next space clears the flag and f begins the third word. Repeated spaces while the flag is false leave the count unchanged. The starter prints words=3. The chapter practice also counts the bytes before the newline.

### Follow each byte in C is fun

- Line 14. C starts the first word. in_word was false before the C. (Index = 0, Byte = C, in_word after the step = true, words = 1)
- Line 12. The space clears in_word. Whitespace ends the current word. (Index = 1, Byte = Space, in_word after the step = false, words = 1)
- Line 14. i starts the second word. The preceding space cleared in_word. (Index = 2, Byte = i, in_word after the step = true, words = 2)
- Line 13. s continues the second word. in_word is already true, so the new-word branch does not run. (Index = 3, Byte = s, in_word after the step = true, words = 2)
- Line 12. The second space clears in_word. The following non-whitespace byte can begin a word. (Index = 4, Byte = Space, in_word after the step = false, words = 2)
- Line 14. f starts the third word. The flag was false at the start of the step. (Index = 5, Byte = f, in_word after the step = true, words = 3)
- Line 13. u continues the third word. in_word is already true. (Index = 6, Byte = u, in_word after the step = true, words = 3)
- Line 13. n continues the third word. The count stays the same until a new word starts. (Index = 7, Byte = n, in_word after the step = true, words = 3)
- Line 10. The loop stops at the newline. Neither the newline nor the later zero is a word byte. (Index = 8, Byte = Newline, in_word after the step = true, words = 3)
- Line 19. The program prints the total. Three transitions began a word. (Index = —, Byte = —, in_word after the step = true, words = 3)

**Watch for:** The counting rule applies to ASCII bytes. At exactly 127 bytes before a newline, the buffer can hold all 127 bytes plus the zero terminator while leaving the newline unread. Longer lines need a separate reading policy. [Part 7 covers encodings and byte classification](https://snowch.github.io/c-foundry/#/chapter/portable-c/7).

**Check:** Counting each run of non-whitespace characters as one word, how many words are in "  C   lab  "?

1. 2
2. 3
3. Every space creates a word

<details><summary>Answer</summary>

2. A non-whitespace character starts a word only when in_word is false, including at the beginning of input.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/arrays-strings/5). Replace Input with one   two, using three spaces. Predict words= and choose Run code. Try three spaces by themselves, then empty Input. Explain why both give zero words. In the practice, add a byte counter and check that one   two contains nine bytes and two words.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- [Read printf(3)](../../manuals/printf.3.txt) (included) — Read conversion specifiers, required argument types, and the return value.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)

Native source: `native/examples/arrays-strings-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=arrays-strings-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

Count all bytes before the first newline, including spaces and tabs. Each consecutive run of non-whitespace bytes counts as one word. Preserve the required output format when implementing the counters. Choose the conversion for each variable’s type and check the documentation if unsure.

### Count characters and words

Edit `native/exercises/textstats.c`, then run:

```sh
make exercise EXERCISE=textstats
```

Chapter workspace command: `make chapter CHAPTER=arrays-strings`.

Generated from dist/part1.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/arrays-strings
