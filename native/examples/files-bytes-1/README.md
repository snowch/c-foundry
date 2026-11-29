# Text and binary file I/O

Complete Linux example, ready to edit and run in the browser terminal.

## 10.1 Text and binary file I/O

A C stream is an interface for reading or writing a sequence of data. A buffer holds bytes temporarily. A FILE * identifies an open stream and lets the program use its buffer and position. This example uses a temporary stream in the Browser Linux POSIX environment; no existing learner file is opened for writing.

`tmpfile` opens a temporary binary stream for writing and reading. Check the pointer before using it. `fputs` writes a string and returns EOF on failure. `fflush` sends buffered output to the host environment and `fseek` moves the position to the start here; each reports failure through its own return value. `fgets` returns NULL on either EOF or an error; use `ferror` to distinguish an error. Read the POSIX contract for errno; the ISO C return/stream indicators are not a general guarantee that errno was set. This prepared guest has also been observed returning EOF on fputs to a read-only stream without setting errno, while the host supplied EBADF. The example clears errno immediately before fputs so this observed failure can be reported even when the guest leaves the number at zero. The other calls use their documented POSIX failure contracts to get the error number. Check the documented failure indicator first, then save errno before cleanup. A nonzero errno value alone does not establish that the current call failed. The open-failure branch calls [perror(3)](https://snowch.github.io/c-foundry/#/manual/perror.3) immediately; it prints the operation and the current error description to stderr. For a failed operation on an open stream, close_failed receives the saved error number by value, closes once, and uses [strerror(3)](https://snowch.github.io/c-foundry/#/manual/strerror.3) for the saved error number. A zero saved after the observed fputs failure gets a message that names the operation and reports the missing number. fclose can fail too; even then the stream is no longer usable. The separate cleanup message cannot replace the original diagnostic. See [errno(3)](https://snowch.github.io/c-foundry/#/manual/errno.3) and [fclose(3)](https://snowch.github.io/c-foundry/#/manual/fclose.3).

### main.c

```c
#include <errno.h>
#include <stdio.h>
#include <string.h>

static int close_failed(FILE *file, const char *operation, int saved) {
    // The caller saved the primary error before cleanup.
    if (fclose(file) == EOF) perror("cleanup fclose");
    if (saved != 0)
        fprintf(stderr, "%s: %s\n", operation, strerror(saved));
    else
        fprintf(stderr, "%s failed (no error number supplied)\n", operation);
    return 1;
}

int main(void) {
    FILE *file = tmpfile();
    if (!file) { perror("open stream"); return 1; }
    errno = 0; // Distinguish an absent fputs error number from a stale one.
    if (fputs("Ada\n", file) == EOF)
        return close_failed(file, "fputs", errno);
    if (fflush(file) == EOF)
        return close_failed(file, "fflush", errno);
    if (fseek(file, 0, SEEK_SET) != 0)
        return close_failed(file, "fseek", errno);
    char line[16];
    if (!fgets(line, sizeof line, file)) {
        int saved = errno;
        if (ferror(file)) return close_failed(file, "fgets", saved);
        fputs("unexpected EOF\n", stderr);
        if (fclose(file) == EOF) perror("fclose");
        return 1;
    }
    if (printf("%s", line) < 0)
        return close_failed(file, "printf", errno);
    if (fclose(file) == EOF) { perror("fclose"); return 1; }
    return 0;
}
```

**Predict before running:** For the original and the negative-seek edit, predict stdout, the operation named on stderr (if any) and whether the process exits successfully.

Output:

```text
Ada
```

On success the checks write Ada, flush the buffer, seek to the start, read the line, check the printf result and close the stream. On a documented write, flush or seek failure, the third argument copies errno before close_failed executes. If fgets returns NULL, capture errno before inspecting the stream; use that saved number only if ferror is set. Unexpected EOF is a separate failure of this program’s expectation, not evidence of an errno error. If opening fails there is no stream to close. Every other exit closes exactly once. The caller can use the nonzero exit status to decide whether to report, recover or propagate failure.

### The stream position moves before the read

Why does fseek(file,0,SEEK_SET) come before fgets?

Why does fseek(file,0,SEEK_SET) come before fgets? Write Ada\n. The update stream position advances past the written text.; fflush; fseek to position 0. Check both operations; reposition before changing from writing to reading.; fgets reads Ada\n. The read starts at the beginning.; fclose. Check close as well as earlier I/O.. This is the supplied temporary update stream. It does not assert that text-stream positions are portable byte counts or that every platform stores a newline as one byte.

This is the supplied temporary update stream. It does not assert that text-stream positions are portable byte counts or that every platform stores a newline as one byte. Illustration of the supplied example; edits do not update this picture.

**Watch for:** Do not inspect errno on success or treat clean EOF as an errno failure. Do not close or use a stream again after fclose, even if the close reports failure. Do not blindly retry a failed write: some data may already have been written. Buffering and persistence are different stages; successful fflush is not a crash-durability guarantee. For a specified byte format, open named files in binary mode using rb or wb.

**Check:** Suppose fseek returns failure and sets errno to EINVAL (invalid argument) in the POSIX environment, and subsequent fclose changes errno. Which value should the primary diagnostic describe?

1. The errno value after fclose
2. The saved EINVAL value from the failed fseek
3. No error if fclose succeeds

<details><summary>Answer</summary>

The saved EINVAL value from the failed fseek. The failed fseek is the primary operation. Copy its documented error number before cleanup, report that saved value and report cleanup failure separately if it occurs.

</details>

**Try:** Edit the example in Browser Linux.  In the Browser Linux source editor, select native/examples/files-bytes-1/main.c. Run the original and predict Ada and exit status 0. Restore the original if needed. Change only fseek(file, 0, SEEK_SET) to fseek(file, -1, SEEK_SET). Seeking before the start of this temporary file fails with EINVAL on the POSIX target. Predict the operation named on stderr and exit status, then choose Run edited source in Linux. The error description text may vary. Explain why no later fgets runs and why fclose is called once. No existing learner file is modified.

**Extend the example:** Restore the original. After the complete if (printf(...)) check (including its return statement), insert int no_more = fgets(line, sizeof line, file) == NULL; and printf("no_more=%d eof=%d error=%d\n", no_more, feof(file) != 0, ferror(file) != 0);. Predict the three fields and run. Compare clean EOF with the negative-seek failure. For another Linux experiment, restore the original and change FILE *file = tmpfile(); to FILE *file = fopen("/dev/null", "r");. The write fails, but the prepared guest may not supply errno. Compare the reported diagnostic with the host if available; in both cases the return value signals failure. For TinyDB, a failed read must not be mistaken for a valid empty record or a successful save; leave existing data unchanged and propagate failure to the caller that decides recovery.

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

