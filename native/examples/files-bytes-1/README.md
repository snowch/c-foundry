# Text and binary file I/O

Complete Linux example, ready to edit and run in the browser terminal.

## 10.1 Text and binary file I/O

A C stream is an interface for reading or writing a sequence of data. A buffer holds bytes temporarily. A FILE * identifies an open stream and lets the program use its buffer and position.

`tmpfile` opens a temporary binary stream for writing and reading. Check the returned pointer before using it. fputs writes a string. fflush sends buffered output to the host environment. fseek moves the position to the start and fgets reads the line. After a read stops, feof and ferror tell you whether the end-of-file or error indicator is set.

### main.c

```c
#include <stdio.h>

int main(void) {
    FILE *file = tmpfile();
    if (!file) return 1;
    if (fputs("Ada\n", file) == EOF || fflush(file) != 0 ||
        fseek(file, 0, SEEK_SET) != 0) { fclose(file); return 1; }
    char line[16];
    if (!fgets(line, sizeof line, file)) { fclose(file); return 1; }
    printf("%s", line);
    if (fclose(file) != 0) return 1;
    return 0;
}
```

Output:

```text
Ada
```

If tmpfile fails, main returns 1. After a successful open, the checks stop at the first failed write, flush or seek and try to close the stream before returning failure. On success, fgets reads Ada and the newline. printf displays the line. The final fclose releases the stream, and the program checks the close result.

### The stream position moves before the read

Why does fseek(file,0,SEEK_SET) come before fgets?

Why does fseek(file,0,SEEK_SET) come before fgets? Write Ada\n. The update stream position advances past the written text.; fflush; fseek to position 0. Check both operations; reposition before changing from writing to reading.; fgets reads Ada\n. The read starts at the beginning.; fclose. Check close as well as earlier I/O.. This is the supplied temporary update stream. It does not assert that text-stream positions are portable byte counts or that every platform stores a newline as one byte.

This is the supplied temporary update stream. It does not assert that text-stream positions are portable byte counts or that every platform stores a newline as one byte. Illustration of the supplied example; edits do not update this picture.

**Watch for:** Arrange a close on every path after a successful open. Output can reach the host without being durable after a crash. For a specified byte format, open named files in binary mode using rb or wb.

**Check:** Does a buffered successful write alone prove crash durability?

1. Yes
2. No

<details><summary>Answer</summary>

No. Buffering and persistence are different stages; even flush is not a universal crash-durability guarantee.

</details>

**Try:** Edit the example in Browser Linux.  In the Browser Linux source editor, select native/examples/files-bytes-1/main.c. After printf("%s", line); insert int no_more = fgets(line, sizeof line, file) == NULL; and printf("no_more=%d eof=%d error=%d\n", no_more, feof(file) != 0, ferror(file) != 0);. Predict the three fields, then choose Run edited source in Linux. Identify the clean end-of-file indicator in the terminal.

**Extend the example:** Restore the original. Change FILE *file = tmpfile(); to FILE *file = NULL; and replace if (!file) return 1; with if (!file) { puts("open failed"); return 0; }. Run the edited program. The assigned NULL is a controlled test of the open-failure branch.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read fread(3)](../../manuals/fread.3.txt) (included) — Check the difference between bytes and complete elements, and detect short reads.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- [Read fgets(3)](../../manuals/fgets.3.txt) (included) — Check the buffer-size argument, newline retention, terminator, and failure result.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

**Use the documentation (optional):** How can fread return fewer complete elements than requested, and how do you distinguish EOF from an I/O error?

<details><summary>Compare your answer</summary>

Both EOF and an I/O error can cause a short read. Inspect the stream’s feof and ferror indicators; do not treat every short read as ordinary EOF.

</details>

Native source: `native/examples/files-bytes-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

