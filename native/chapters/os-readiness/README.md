# Chapter 42: Readiness, nonblocking I/O and signals

Part 8: Concurrency in C. Teaching baseline: C17.

A descriptor may have no bytes yet rather than be finished. Use actual local pipes and bounded readiness checks, then controlled error sequences and a self-directed signal to separate OS observations from retry policy. Browser Linux or a supported native POSIX host is required for these operations, not the inline ISO C sandbox.

## Outcomes

- Interpret readiness, timeouts, buffered data, hangup and read returning EOF.
- Preserve flags, distinguish nonblocking errors and retain partial progress under bounded retries.
- Use sigaction and a signal flag without making timing or automatic restart claims.

## 42.1 Poll and buffered EOF

Readiness indicates possible progress on a descriptor, not a whole message.

After [descriptor byte streams](https://snowch.github.io/c-foundry/#/chapter/os-fd-io/1) and [mapped file visibility](https://snowch.github.io/c-foundry/#/chapter/os-mapping/2), return to pipe bytes that arrive asynchronously. POSIX poll takes an array of pollfd records, the count of records, and a timeout in milliseconds; zero asks for an immediate observation, positive values bound the requested wait, and -1 waits indefinitely. A positive return counts descriptors with reported events, zero means timeout, and -1 means error (possibly EINTR). POLLIN means input can be read without blocking in the observed state; POLLHUP reports hangup, not proof that every buffered byte has been consumed. Read the revents bits individually because event combinations vary. In this single-threaded fixture the only writer is ours. Four known bytes fit in the newly created empty pipe; we deliberately reject any unexpected short transfer. Unlike the general partial-I/O loop in the File descriptors and partial I/O chapter, this is a tightly controlled readiness fixture.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <poll.h>
#include <stdio.h>
#include <unistd.h>

int main(void) {
    int p[2];
    if (pipe(p) == -1) return 1;
    int rc = 2;
    int writer = p[1];
    struct pollfd watch = { .fd = p[0], .events = POLLIN };
    /* Neither endpoint has another user in this fixture. */
    int empty = poll(&watch, 1, 0) == 0;
    const char bytes[] = "C17!";
    char got[4], tail;
    if (!empty || write(writer, bytes, 4) != 4 ||
        poll(&watch, 1, 0) != 1 || !(watch.revents & POLLIN))
        goto done;
    int ready = 1;
    int closed = close(writer);
    writer = -1;
    if (closed == -1) goto done;
    /* A hangup may coexist with unread bytes. Read before reporting EOF. */
    if (poll(&watch, 1, 0) != 1 ||
        !(watch.revents & POLLIN) ||
        (watch.revents & (POLLERR | POLLNVAL)) ||
        read(p[0], got, sizeof got) != 4)
        goto done;
    if (poll(&watch, 1, 0) != 1 ||
        !(watch.revents & POLLHUP) || read(p[0], &tail, 1) != 0)
        goto done;
    printf("empty_timeout=%d ready=%d drained=%.4s eof=1\n",
           empty, ready, got);
    rc = 0;
done:
    if (writer != -1 && close(writer) == -1) rc = 3;
    if (close(p[0]) == -1) rc = 3;
    return rc;
}
```

**Predict before running:** Predict the first poll result, the drained bytes, and when EOF becomes observable.

Output:

```text
empty_timeout=1 ready=1 drained=C17! eof=1
```

The first poll observes a live empty pipe without waiting. The write makes bytes available. Close the only writer, then poll and drain the buffered bytes before the final read returns zero. The code checks required bits rather than whole event masks. Both acquired descriptors are closed exactly once.

**Pipe readiness and consumption**

| Pipe state | Observation | Next action |
| --- | --- | --- |
| Live, empty | poll returns 0 | Wait later or report timeout |
| Bytes queued | POLLIN | Read actual bytes |
| Writer closed, bytes queued | Readable; HUP may coexist | Drain bytes |
| Writer closed, drained | POLLHUP; read returns zero | EOF |

**Watch for:** Do not replace a read with a poll result or interpret POLLHUP as permission to discard queued bytes. In concurrent code readiness may change before the next operation; use nonblocking I/O and handle would-block.

**Check:** The writer closes with four unread bytes queued. What should the reader do?

1. Report EOF immediately and drop all queued bytes
2. Read the available bytes, then observe EOF through read returning zero
3. Expect poll to return the four-byte message itself

<details><summary>Answer</summary>

Read the available bytes, then observe EOF through read returning zero. Hangup and unread data can coexist. Consume the queued bytes before a zero-byte result establishes end of stream.

</details>

**Try:** Edit the example in Browser Linux.  Change "C17!" to "C23?" and predict drained=C23? with all flags unchanged. In Browser Linux edit native/examples/os-readiness-1/main.c and run make example EXAMPLE=os-readiness-1 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: poll (included in the explanation above) — Course contract, not a bundled poll manual: poll reports descriptors with events, zero on timeout or -1 with errno. Inspect revents bits; drain readable bytes before treating read returning zero as EOF. A positive timeout is a requested wait in milliseconds, not a real-time promise.

**Optional further reading (internet required):**

- [POSIX readiness: poll](https://pubs.opengroup.org/onlinepubs/9799919799/functions/poll.html)

Native source: `native/examples/os-readiness-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-readiness-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 42.2 Nonblocking flags and bounded retries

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

## 42.3 Signal dispositions and interruption policy

A signal is a notification; a handler is not a general-purpose callback.

POSIX sigaction installs a disposition, optionally returning the previous disposition, with an explicit mask and flags. In this single-threaded demonstration the handler only assigns a volatile sig_atomic_t variable. This supports the simple asynchronous flag access; it is not a general thread synchronization primitive. Avoid stdio, malloc and other operations not guaranteed async-signal-safe inside a handler. The program selects SIGUSR1, unblocks it while saving the earlier mask, raises the signal on itself, checks the flag, then restores the mask and prior disposition. SA_RESTART requests restarting certain interrupted operations; some calls still fail with EINTR and some operations restart by default or by platform rules. Do not infer that any particular system call was interrupted: no timing or scheduler dependency is needed here. The prior lesson separately checks retry and termination using a controlled script.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <signal.h>
#include <stdio.h>

static volatile sig_atomic_t observed;
static void note(int signo) {
    (void)signo;
    observed = 1;
}

int main(void) {
    struct sigaction action = { .sa_flags = 0 }, previous;
    sigset_t one, old_mask;
    const int chosen = SIGUSR1;
    if (sigemptyset(&action.sa_mask) == -1 ||
        sigemptyset(&one) == -1 || sigaddset(&one, chosen) == -1)
        return 1;
    action.sa_handler = note;
    action.sa_flags = 0; /* No SA_RESTART request. */
    if (sigaction(chosen, &action, &previous) == -1) return 2;
    int rc = 3;
    if (sigprocmask(SIG_UNBLOCK, &one, &old_mask) == 0) {
        observed = 0;
        int before = observed == 0;
        if (raise(chosen) == 0 && observed == 1) {
            printf("before=%d flag_set=1 restart_requested=%d\n",
                   before, !!(action.sa_flags & SA_RESTART));
            rc = 0;
        }
        if (sigprocmask(SIG_SETMASK, &old_mask, NULL) == -1) rc = 4;
    }
    if (sigaction(chosen, &previous, NULL) == -1) rc = 4;
    return rc;
}
```

**Predict before running:** Predict the raw observed flag before and after raise. Then predict before (the Boolean check observed == 0 before raising), flag_set, and whether SA_RESTART was requested.

Output:

```text
before=1 flag_set=1 restart_requested=0
```

The signal is self-directed while unblocked. The raw observed flag starts at zero and is one after raise. The output before=1 is the Boolean check observed == 0 before raising, whereas flag_set=1 confirms the raw flag became one. The flag is checked outside the handler. There is no formatted output or dynamic allocation in the handler, and the old disposition and mask are restored. The output records the requested SA_RESTART policy, not the restart of a syscall.

**Notification and normal control flow**

| Stage | Owner | Action |
| --- | --- | --- |
| Install | Normal code | Save old disposition and mask |
| Raise | Normal code | Deliver self-directed signal |
| Handle | Signal handler | Set the flag |
| Observe and restore | Normal code | Check flag; restore state |

**Watch for:** Do not use signal delivery as a sleep substitute or use a handler to perform normal I/O work. Even with SA_RESTART, check return values and error codes according to each function contract.

**Check:** Which action should this simple signal handler take?

1. Assign the sig_atomic_t flag only
2. Print the signal message using printf
3. Assume an interrupted read resumed successfully

<details><summary>Answer</summary>

Assign the sig_atomic_t flag only. The flag is the handler’s only job. Normal code can inspect it and decide what to do next.

</details>

**Try:** Edit the example in Browser Linux.  Change action.sa_flags = 0 to action.sa_flags = SA_RESTART. Predict restart_requested=1, with the other values unchanged. In Browser Linux edit native/examples/os-readiness-3/main.c and run make example EXAMPLE=os-readiness-3 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: sigaction (included in the explanation above) — Course contract, not a bundled sigaction manual: set handler, signal mask and flags; check return and restore previous disposition. SA_RESTART applies to some calls only; a simple signal handler sets a volatile sig_atomic_t flag.

**Optional further reading (internet required):**

- [POSIX signal dispositions: sigaction](https://pubs.opengroup.org/onlinepubs/9799919799/functions/sigaction.html)

Native source: `native/examples/os-readiness-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-readiness-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Predict, edit and verify a finite readiness lifecycle.

1. Edit the pipe payload to C23? and compare the actual drained bytes after the writer closes.
2. Edit only the actual nonblocking message to NO, leaving scripted=OK; trace the retry offset independently.
3. Request SA_RESTART in lesson 3 and check the requested flag; do not claim actual interrupted calls were restarted.
4. Run the edited checker after transferring all three edits. The separate maintainer mutation audit requires pristine starters; do not run it on edited work or restore over your drafts.

### Check your work

- POLLIN means potential progress; HUP does not discard buffered bytes.
- Would-block is not EOF. EINTR cannot discard prior progress.
- Self-directed signal flag changes are actual; the interruption script is controlled.

Audit command (checks the documented portable target, not every extension):

```sh
python3 tools/check_os_e24.py --compiler gcc --chapter readiness --learner-edited
```

Chapter workspace command: `make chapter CHAPTER=os-readiness`.

Generated from dist/part8.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/os-readiness
