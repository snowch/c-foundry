# Descriptor ownership, short reads and EOF

Complete Linux example, ready to edit and run in the browser terminal.

## 40.1 Descriptor ownership, short reads and EOF

A descriptor identifies an open resource; a short positive read is not EOF.

Read [read(2)](https://snowch.github.io/c-foundry/#/manual/read.2) in the bundled manual. POSIX read returns a signed count: positive bytes transferred, zero for EOF on this nonempty pipe request, or -1 on error with errno set. The requested count here is at most two; four bytes therefore require at least two positive reads. A smaller positive result advances by that count, not the requested count. The write end is closed after transferring the four bytes; with no other writer, the reader can observe EOF. Each descriptor has a clear owner; the program attempts to close acquired descriptors on success and failure, reporting close failure on the normal completion path. An ISO C FILE stream is a library object with its own buffering and state; successful POSIX fdopen associates a descriptor with a stream, and fclose closes its associated descriptor on success. Do not mix stream and descriptor I/O without handling their coordination rules.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

static int write_frame(int fd, const char *data, size_t size) {
    size_t done = 0;
    while (done < size) {
        ssize_t n = write(fd, data + done, size - done);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) return 0;
        done += (size_t)n;
    }
    return 1;
}
int main(void) {
    int ends[2];
    const char payload[] = "C17!";
    if (pipe(ends) == -1) return 1;
    int ok = write_frame(ends[1], payload, sizeof payload - 1);
    if (close(ends[1]) == -1 || !ok) {
        close(ends[0]);
        return 2;
    }
    char received[4], extra;
    size_t done = 0, calls = 0;
    while (done < sizeof received) {
        size_t remaining = sizeof received - done;
        size_t request = remaining < 2 ? remaining : 2;
        ssize_t n = read(ends[0], received + done, request);
        if (n < 0 && errno == EINTR) continue;
        if (n < 0) { close(ends[0]); return 3; }
        if (n == 0) { close(ends[0]); return 4; }
        done += (size_t)n;
        ++calls;
    }
    ssize_t end;
    do { end = read(ends[0], &extra, 1); } while (end < 0 && errno == EINTR);
    if (close(ends[0]) == -1 || end != 0) return 5;
    if (memcmp(received, payload, sizeof received) != 0) return 6;
    printf("bytes=%zu message=%.4s at_least_two_reads=%d eof=%d\n",
           done, received, calls >= 2, end == 0);
    return 0;
}
```

**Predict before running:** Predict the four bytes and whether at least two positive reads and final EOF will be observed.

Output:

```text
bytes=4 message=C17! at_least_two_reads=1 eof=1
```

The small bounded write finishes before the first read. The reader requests no more than two bytes per call, retries EINTR and checks each positive count. EOF before all four bytes is a truncated frame; EOF after the four bytes confirms the exact length. This four-byte run demonstrates bounded multiple reads, not necessarily a positive result shorter than its request. The printed boolean is stable even if actual positive reads split differently. The independent checker also uses a three-byte truncated frame with two-byte requests, observes a short positive return and requires rejection at EOF.

**Read outcomes for a nonempty pipe request**

| Return | Meaning | Action |
| --- | --- | --- |
| Positive | Bytes transferred | Advance by actual count |
| 0 | EOF | Stop; reject an incomplete frame |
| -1, EINTR | Interrupted before transfer | Retry with unchanged offset |
| -1, other error | Failure | Close owned descriptor and report failure |

**Watch for:** Do not assume one read fills a buffer or that zero means a temporary error. Do not interpret a negative ssize_t as size_t before checking it. Do not use an uninitialized or closed descriptor. The small pipe fixture does not imply every large blocking write can finish before a reader starts.

**Check:** What should happen after a positive read smaller than the requested count?

1. Advance by the actual count and continue
2. Treat it as EOF
3. Advance by the requested size

<details><summary>Answer</summary>

Advance by the actual count and continue. The returned number is the count actually transferred. Only zero on this nonempty request indicates EOF.

</details>

**Try:** Edit the example in Browser Linux.  Change "C17!" to "C23?" and predict bytes=4 message=C23? at_least_two_reads=1 eof=1. Edit native/examples/os-fd-io-1/main.c in Browser Linux and run make example EXAMPLE=os-fd-io-1 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string
- Course notes: main (included in the explanation above) — Check the supported forms of main and what returning a status means.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)
- [C reference: main](https://en.cppreference.com/w/c/language/main_function.html)

Native source: `native/examples/os-fd-io-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-fd-io-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

