# Nonblocking flags and bounded retries

Complete Linux example, ready to edit and run in the browser terminal.

## 41.2 Nonblocking flags and bounded retries

Keep descriptor flags and distinguish a temporary lack of bytes from EOF.

POSIX fcntl(fd, F_GETFL) retrieves file status flags. Set O_NONBLOCK with F_SETFL and the old flags ORed in; replacing the entire set can drop unrelated status flags. The change applies to the open file description and may affect aliases. Read returning -1 requires checking errno; for nonblocking input EAGAIN or EWOULDBLOCK means try again when ready, not EOF. A zero result means EOF for a nonzero request on this pipe after the last writer closes. EINTR means the operation was interrupted; a positive count must still advance the offset. The actual pipe checks are separated from a deterministic event script: BYTE, INTERRUPT, NOT_READY, TIMEOUT and ERROR. Eight attempts are a finite budget, not a measured deadline. RETRY-like events consume an attempt but no bytes; a real program should return to a bounded readiness wait (lesson 42.3), not poll with zero timeout repeatedly.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <unistd.h>

enum Event { INTERRUPT, NOT_READY, BYTE, TIMEOUT, ERROR };
enum Result { COMPLETE, EXPIRED, FAILED, BUDGET };

static enum Result scripted(const enum Event *events, size_t n,
                            char out[2]) {
    char scratch[2];
    size_t used = 0;
    for (size_t attempt = 0; attempt < n && attempt < 8; ++attempt) {
        switch (events[attempt]) {
        case INTERRUPT: /* simulated EINTR */ continue;
        case NOT_READY: /* simulated EAGAIN */ continue;
        case TIMEOUT: return EXPIRED;
        case ERROR: return FAILED;
        case BYTE:
            scratch[used] = "OK"[used];
            if (++used == sizeof scratch) {
                out[0] = scratch[0];
                out[1] = scratch[1];
                return COMPLETE;
            }
        }
    }
    return BUDGET;
}

int main(void) {
    int p[2];
    if (pipe(p) == -1) return 1;
    int writer = p[1], rc = 2;
    int flags = fcntl(p[0], F_GETFL);
    char got[2], byte;
    const char message[] = "OK";
    if (flags == -1 || fcntl(p[0], F_SETFL, flags | O_NONBLOCK) == -1)
        goto done;
    int after = fcntl(p[0], F_GETFL);
    if (after == -1 || !(after & O_NONBLOCK) ||
        (after & flags) != flags) goto done;
    ssize_t n = read(p[0], &byte, 1);
    if (n != -1 || (errno != EAGAIN && errno != EWOULDBLOCK))
        goto done;
    if (write(writer, message, 2) != 2 || read(p[0], got, 2) != 2)
        goto done;
    int closed = close(writer);
    writer = -1;
    if (closed == -1 || read(p[0], &byte, 1) != 0) goto done;

    /* Controlled events, not claims about actual interrupted syscalls. */
    char published[2] = {'-', '-'};
    const enum Event success[] = {BYTE, INTERRUPT, NOT_READY, BYTE};
    const enum Event late[] = {BYTE, TIMEOUT};
    const enum Event error[] = {BYTE, ERROR};
    const enum Event many[] = {INTERRUPT, INTERRUPT, INTERRUPT, INTERRUPT,
                               INTERRUPT, INTERRUPT, INTERRUPT, INTERRUPT, BYTE};
    if (scripted(success, 4, published) != COMPLETE ||
        published[0] != 'O' || published[1] != 'K' ||
        scripted(late, 2, published) != EXPIRED ||
        scripted(error, 2, published) != FAILED ||
        scripted(many, 9, published) != BUDGET ||
        published[0] != 'O' || published[1] != 'K') goto done;
    printf("would_block=1 bytes=%.2s eof=1 scripted=%.2s timeout_error_budget=1\n",
           got, published);
    rc = 0;
done:
    if (writer != -1 && close(writer) == -1) rc = 3;
    if (close(p[0]) == -1) rc = 3;
    return rc;
}
```

**Predict before running:** Predict the actual pipe result before writing and after closing the writer. Trace the scripted offset through BYTE, INTERRUPT, NOT_READY, BYTE.

Output:

```text
would_block=1 bytes=OK eof=1 scripted=OK timeout_error_budget=1
```

The actual empty pipe returns would-block; two written bytes are read before EOF. The script writes bytes to scratch, ignoring interruption and temporary unavailability without resetting used. It publishes only when both bytes arrive; a timeout, error or exhausted budget never overwrites the earlier complete output. The script does not cause an actual kernel interruption.

**Progress in the event script**

| Event | Used bytes | Published result |
| --- | --- | --- |
| BYTE | 1 | Unchanged |
| INTERRUPT | 1 | Unchanged |
| NOT_READY | 1 | Unchanged |
| BYTE | 2 | OK |
| TIMEOUT / ERROR before complete | Incomplete | Previous result retained |

**Watch for:** Inspect errno only when the operation reports an error. Retrying forever is not a timeout strategy. A readiness loop needs a finite attempt budget or absolute monotonic deadline; a fresh full timeout after each EINTR can extend the total wait.

**Check:** An attempt returns EINTR after a prior successful byte. What happens to the prior byte?

1. Discard it, restart the entire stream
2. Count the interrupted call as another byte
3. Keep the known offset; only a later positive count advances it

<details><summary>Answer</summary>

Keep the known offset; only a later positive count advances it. Previously transferred bytes remain part of the stream; an interrupted attempt supplies no additional count.

</details>

**Try:** Edit the example in Browser Linux.  Change only the actual message literal "OK" to "NO", leaving the scripted oracle unchanged. Expect bytes=NO and scripted=OK. In Browser Linux edit native/examples/os-readiness-2/main.c and run make example EXAMPLE=os-readiness-2 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: fcntl (included in the explanation above) — Course contract, not a bundled fcntl manual: check F_GETFL against -1, preserve other status flags by ORing O_NONBLOCK, then check F_SETFL. EAGAIN or EWOULDBLOCK on a nonblocking read is not EOF.
- Course notes: poll (included in the explanation above) — Course contract, not a bundled poll manual: poll reports descriptors with events, zero on timeout or -1 with errno. Inspect revents bits; drain readable bytes before treating read returning zero as EOF. A positive timeout is a requested wait in milliseconds, not a real-time promise.

**Optional further reading (internet required):**

- [POSIX descriptor status: fcntl](https://pubs.opengroup.org/onlinepubs/9799919799/functions/fcntl.html)
- [POSIX readiness: poll](https://pubs.opengroup.org/onlinepubs/9799919799/functions/poll.html)

**Use the documentation (optional):** Does EAGAIN establish EOF on a live nonblocking pipe?

<details><summary>Compare your answer</summary>

No. No bytes are available now; a later readiness observation may permit progress.

</details>

Native source: `native/examples/os-readiness-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-readiness-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

