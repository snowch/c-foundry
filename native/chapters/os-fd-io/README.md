# Chapter 40: File descriptors and partial I/O

Part 8: Concurrency in C. Teaching baseline: C17.

POSIX descriptors are integer handles for open resources; C stdio streams are library objects that may buffer I/O. A successful read or write can transfer fewer bytes than requested. Learn to count progress, distinguish EOF from error, and preserve partial results. The first example uses a real local pipe; the second uses an explicitly scripted write adapter to exercise results that ordinary small writes may not reliably produce. Both use POSIX types and run in Browser Linux or a supported native POSIX host.

## Outcomes

- Track descriptor ownership and distinguish EOF, errors and short reads.
- Use actual bounded reads and count bytes before interpreting the result.
- Retry interruption without losing progress; report partial transfer and stop on zero write.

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

## 40.2 Recoverable interruption and partial writes

A partial write accepts some bytes even if a later call fails.

A real POSIX write may return a positive short count, or -1 with errno such as EINTR before transferring bytes. Retry interruption at the same offset; advance only after a positive count. Return the completed count on other failures so callers do not blindly repeat bytes that were already transferred. A zero result for a nonempty request cannot advance this loop, so the wrapper reports EIO rather than spinning. The example uses a finite scripted sink, not an observed physical I/O device: -1 in its script means return -1 with EINTR, -2 means return -1 with EIO, and nonnegative steps are positive byte counts or zero. A real sink could call write with its owned descriptor; this adapter copies only the accepted bytes into a bounded array and records call counts. The script is finite and rejects excess requests. An interrupted call may be retried; indefinite interruption or nonblocking EAGAIN needs a caller policy, not a busy retry loop.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <stdio.h>
#include <string.h>
#include <sys/types.h>

typedef ssize_t (*Sink)(void *, const char *, size_t);
struct Result { size_t done; int error; };

static struct Result write_all(Sink sink, void *context,
                               const char *data, size_t size) {
    size_t done = 0;
    while (done < size) {
        ssize_t n = sink(context, data + done, size - done);
        if (n < 0) {
            int error = errno;
            if (error == EINTR) continue;
            return (struct Result){done, error};
        }
        if (n == 0 || (size_t)n > size - done)
            return (struct Result){done, EIO};
        done += (size_t)n;
    }
    return (struct Result){done, 0};
}

struct Script {
    const int *steps;
    size_t length, calls, used;
    char observed[4];
};
static ssize_t scripted_write(void *context, const char *data, size_t size) {
    struct Script *s = context;
    size_t i = s->calls++;
    if (i >= s->length) { errno = EIO; return -1; }
    int step = s->steps[i];
    if (step < 0) {
        errno = step == -1 ? EINTR : EIO;
        return -1;
    }
    if ((size_t)step > size || (size_t)step > sizeof s->observed - s->used) {
        errno = EIO;
        return -1;
    }
    memcpy(s->observed + s->used, data, (size_t)step);
    s->used += (size_t)step;
    return step;
}
static void example(const char *label, const int *steps, size_t count) {
    struct Script s = {.steps = steps, .length = count};
    const char payload[] = "C17!";
    struct Result r = write_all(scripted_write, &s, payload, sizeof payload - 1);
    printf("%s done=%zu bytes=%.*s failed=%d calls=%zu\n",
           label, r.done, (int)s.used, s.observed, r.error != 0, s.calls);
}
int main(void) {
    const int interrupted[] = {1, -1, 2, 1};
    const int partial[] = {2, -2};
    const int zero[] = {0};
    example("interrupted", interrupted, sizeof interrupted / sizeof interrupted[0]);
    example("partial", partial, sizeof partial / sizeof partial[0]);
    example("zero", zero, sizeof zero / sizeof zero[0]);
    return 0;
}
```

**Predict before running:** Predict completed bytes, calls and failure for all three scripts. Which case leaves two bytes accepted?

Output:

```text
interrupted done=4 bytes=C17! failed=0 calls=4
partial done=2 bytes=C1 failed=1 calls=2
zero done=0 bytes= failed=1 calls=1
```

The first script accepts one byte, reports EINTR without copying anything, then accepts two and one. The second accepts two bytes before reporting EIO; the returned offset stays two. The third returns zero on its first call, so the result reports zero progress and failure. The printed bytes come from the independent bounded sink, not the input pointer or the requested size. The failed boolean reports failure, not the exact error identity; the checker separately compares Result.error to symbolic error constants including a distinct non-EINTR error.

**Watch for:** Do not restart a partial write from byte zero or count an interrupted or zero-progress call as success. Do not mistake this finite scripted adapter for an actual kernel interrupt, storage durability or proof of a device performance property.

**Check:** What does a later EIO after two accepted bytes mean to the caller?

1. No bytes could have been transferred
2. Two bytes were accepted; report partial progress and failure
3. The entire buffer was written

<details><summary>Answer</summary>

Two bytes were accepted; report partial progress and failure. A later failure does not undo positive counts already returned by earlier calls.

</details>

**Try:** Edit the example in Browser Linux.  Edit the example payload from "C17!" to "C23?". Predict the complete message and partial bytes C2, with the same done/failure/call counts. Run only the edited example and compare the three lines.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string
- Course notes: main (included in the explanation above) — Check the supported forms of main and what returning a status means.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)
- [C reference: main](https://en.cppreference.com/w/c/language/main_function.html)

**Use the documentation (optional):** Can a partial write be counted as a complete transfer?

<details><summary>Compare your answer</summary>

No. Advance only by the returned positive count; report remaining work and errors.

</details>

Native source: `native/examples/os-fd-io-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-fd-io-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Defend a bounded byte-transfer contract with independent output and failure checks.

1. Predict the real pipe output, including the minimum number of positive reads.
2. Edit the four message bytes and compare the actual result with your independently written line.
3. Run the scripted write example and explain every return, including the interrupted call, partial error and zero progress.
4. Use the independent checker for actual short reads, EOF/error and scripted failure cases.

### Check your work

- A zero read is EOF for this nonempty request, not a successful byte transfer.
- Only positive counts advance the offset; the first error preserves the number already transferred.
- The scripted write adapter models outcomes; it does not demonstrate an actual OS interrupt.

Audit command (checks the documented portable target, not every extension):

```sh
python3 tools/check_os_fd_io.py --compiler gcc
```

Chapter workspace command: `make chapter CHAPTER=os-fd-io`.

Generated from dist/part8.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/os-fd-io
