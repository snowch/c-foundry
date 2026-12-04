# Recoverable interruption and partial writes

Complete Linux example, ready to edit and run in the browser terminal.

## 39.2 Recoverable interruption and partial writes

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

