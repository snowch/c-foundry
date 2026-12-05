# Stream errors, EOF, and saved positions

Complete Linux example, ready to edit and run in the browser terminal.

## 33.9 Stream errors, EOF, and saved positions

Distinguish EOF from an I/O error, and treat a text-stream position as a saved cookie rather than an arithmetic byte offset.

tmpfile creates a binary update stream in this fixture; fgetpos/fsetpos also provide portable saved-position operations for text streams. Keep fgetc's result in int; EOF can mean exhaustion or read error. After the loop, the lesson checks both feof and ferror before close. A text-mode position may encode stream state rather than a physical byte count, and fpos_t need not be an integer. The write/flush/seek sequence prepares this update stream for reading. When adapting a manual example, identify the stream mode, each saved position and failure indicator before copying the code. A documented example does not remove the need to check I/O and close failures. A clean EOF after the complete expected record is normal; EOF before all declared fields arrive means truncated data. On a documented I/O failure, save the applicable errno before cleanup and decide whether the cause can change. The TinyDB load API returns FILE_IO for open/read/close failures and FILE_FORMAT for truncated or invalid bytes. Its aggregate status does not identify a particular POSIX errno, and its failed load leaves the existing table usable. Correct the source path or repair the input before retrying. If the cause cannot be corrected, report and propagate the failure while keeping the last valid table. A successful load is separate from any storage durability guarantee.

### main.c

```c
#include <stdio.h>
#include <string.h>

int main(void) {
    FILE *file = tmpfile();
    if (!file) return 1;
    int ok = fputs("Ada\nGrace\n", file) >= 0 && fflush(file) == 0 && fseek(file, 0, SEEK_SET) == 0;
    char first[16], second[16], again[16]; fpos_t position;
    if (ok) ok = fgets(first, sizeof first, file) != NULL && fgetpos(file, &position) == 0 && fgets(second, sizeof second, file) != NULL;
    if (ok) ok = fsetpos(file, &position) == 0 && fgets(again, sizeof again, file) != NULL;
    int ch; if (ok) while ((ch = fgetc(file)) != EOF) { }
    if (ok) ok = feof(file) && !ferror(file);
    if (fclose(file) != 0) ok = 0;
    if (!ok) return 1;
    printf("revisited=%d clean_eof=1\n", strcmp(second, again) == 0);
    return 0;
}
```

**Predict before running:** Suppose a record needs exactly four payload bytes. Predict the difference between clean EOF after all four bytes and clean EOF after only three. Which stream indicators separate read error from exhaustion?

Output:

```text
revisited=1 clean_eof=1
```

The first fgets reads Ada. fgetpos saves the position immediately before Grace; a second fgets reads Grace, fsetpos restores the saved position and the third read retrieves the same line. The fgetc loop reaches EOF and explicitly checks both indicators. fclose is checked even after a failed operation.

**Watch for:** Feof predicts nothing about the next read: it is set only after a read reaches EOF. Also, ISO C fseek uses long; very large database files may need a wider, platform-specific seek adapter.

**Check:** The last declared record has four payload bytes, but fgets or fgetc reaches clean EOF after only three. What should a bounded loader do?

1. Accept because feof is true
2. Retry unchanged bytes until EOF clears
3. Reject the truncated record and preserve the previous valid data

<details><summary>Answer</summary>

Reject the truncated record and preserve the previous valid data. Clean EOF after a complete expected record can be normal. Here one declared byte is missing, so the record is incomplete even if ferror is false. Preserve the last valid table, and do not treat fpos_t as a byte count.

</details>

**Try:** Edit the example in Browser Linux.  Save your current draft before restoring or editing, and paste it back when finished. In Browser Linux select native/examples/portable-c-9/main.c. Change Ada\nGrace\n to Ada\nLinus, with no final newline. Run edited source in Linux. Expect revisited=1 clean_eof=1. Explain why both reads can still retrieve the final complete record before the EOF test.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read ferror(3)](../../manuals/ferror.3.txt) (included) — Distinguish a stream error from ordinary end-of-file.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

**Use the documentation (optional):** When a stream read returns EOF, how do you tell ordinary end-of-file from an I/O error?

<details><summary>Compare your answer</summary>

Inspect the stream indicators: feof identifies end-of-file and ferror identifies an error. A returned EOF value alone does not distinguish them.

</details>

Native source: `native/examples/portable-c-9/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-9 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

