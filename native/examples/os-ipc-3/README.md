# A bounded exchange and cleanup

Complete Linux example, ready to edit and run in the browser terminal.

## 42.3 A bounded exchange and cleanup

Compose readiness, bounded progress, completion and resource ownership in one local lifecycle.

Combine the last five lessons. This final bounded fixture sends exactly one length-two frame over a local socketpair; it has no other process or thread using either endpoint. Use F_GETFL and F_SETFL with O_NONBLOCK, then poll for read or write readiness. A one-byte request makes offsets visible; return PROGRESS only for a returned count of one, RETRY for EINTR or would-block, TIMEOUT for a zero poll result, ERROR for other failures, and EOF_SEEN only for read returning zero. Write is safe in this fixture because the peer stays open until cleanup; the prior lesson explains the SIGPIPE policy for possible peer closure. Up to twelve attempts with a ten-millisecond requested poll wait bound opportunities for progress (not a real-time guarantee). Each retry returns to poll rather than spinning on a raw I/O call. After all bytes are written, half-close. Collect the declared header and payload in a local candidate and require EOF at exactly that boundary. The driver publishes only after successful acquisition, transfer and cleanup. Separate scripted adapters drive would-block/interruption (RETRY), timeout during partial data, error, early EOF and budget exhaustion without predicting actual kernel timing.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <stdio.h>
#include <sys/socket.h>
#include <unistd.h>

enum Step { PROGRESS, RETRY, TIMEOUT, ERROR, EOF_SEEN };
enum Result { OK, EXPIRED, FAILED, BUDGET };
typedef enum Step (*Transfer)(int, int, unsigned char *, void *);

static enum Step actual(int fd, int sending, unsigned char *byte, void *ctx) {
    (void)ctx;
    struct pollfd p = { .fd = fd, .events = sending ? POLLOUT : POLLIN };
    int ready = poll(&p, 1, 10); /* Finite wait, even after an interrupted call. */
    if (ready == -1) return errno == EINTR ? RETRY : ERROR;
    if (!ready) return TIMEOUT;
    if (p.revents & (POLLERR | POLLNVAL)) return ERROR;
    if (!(p.revents & (sending ? POLLOUT : (POLLIN | POLLHUP)))) return ERROR;
    ssize_t n = sending ? write(fd, byte, 1) : read(fd, byte, 1);
    if (n == 1) return PROGRESS;
    if (n == 0) return sending ? ERROR : EOF_SEEN;
    return errno == EINTR || errno == EAGAIN || errno == EWOULDBLOCK
        ? RETRY : ERROR;
}

/* Send one frame (length two), drain to EOF, then publish. */
static enum Result exchange(int s[2], Transfer step, void *ctx,
                            unsigned char out[2]) {
    unsigned char wire[] = {2,'O','K'}, received[3];
    size_t sent = 0, used = 0;
    for (unsigned i = 0; i < 12; ++i) {
        int sending = sent < sizeof wire;
        unsigned char byte = sending ? wire[sent] : 0;
        enum Step e = step(s[sending ? 0 : 1], sending, &byte, ctx);
        if (e == RETRY) continue;
        if (e == TIMEOUT) return EXPIRED;
        if (e == ERROR) return FAILED;
        if (sending) {
            if (e != PROGRESS) return FAILED;
            if (++sent == sizeof wire && shutdown(s[0], SHUT_WR) == -1)
                return FAILED;
        } else if (e == PROGRESS) {
            if (used == sizeof received) return FAILED;
            received[used++] = byte;
        } else if (e == EOF_SEEN) {
            if (used != sizeof received || received[0] != 2) return FAILED;
            out[0] = received[1];
            out[1] = received[2];
            return OK;
        }
    }
    return BUDGET;
}

struct Script { const enum Step *events; size_t n, at; };
static enum Step scripted(int fd, int sending, unsigned char *byte, void *ctx) {
    (void)fd;
    (void)sending;
    struct Script *script = ctx;
    if (script->at == script->n) return ERROR;
    *byte = script->at <= 4 ? 2 : 'X';
    return script->events[script->at++];
}

static enum Result run(Transfer step, void *ctx, unsigned char out[2],
                       unsigned *closed) {
    int s[2];
    if (socketpair(AF_UNIX, SOCK_STREAM, 0, s) == -1) return FAILED;
    enum Result result = FAILED;
    unsigned char candidate[2] = {'-','-'};
    int flags0 = fcntl(s[0], F_GETFL), flags1 = fcntl(s[1], F_GETFL);
    if (flags0 != -1 && flags1 != -1 &&
        fcntl(s[0], F_SETFL, flags0 | O_NONBLOCK) == 0 &&
        fcntl(s[1], F_SETFL, flags1 | O_NONBLOCK) == 0)
        result = exchange(s, step, ctx, candidate);
    if (close(s[0]) == 0) ++*closed;
    else result = FAILED;
    if (close(s[1]) == 0) ++*closed;
    else result = FAILED;
    if (result == OK) { out[0] = candidate[0]; out[1] = candidate[1]; }
    return result;
}

int main(void) {
    unsigned char out[2] = {'-','-'};
    unsigned closed = 0;
    if (run(actual, NULL, out, &closed) != OK || closed != 2)
        return 1;
    const enum Step timeout[] = {PROGRESS, RETRY, PROGRESS, PROGRESS,
                                 PROGRESS, PROGRESS, TIMEOUT};
    const enum Step error[] = {PROGRESS, ERROR};
    const enum Step early_eof[] = {PROGRESS, PROGRESS, PROGRESS, PROGRESS, EOF_SEEN};
    const enum Step stalled[] = {RETRY, RETRY, RETRY, RETRY, RETRY, RETRY,
                                 RETRY, RETRY, RETRY, RETRY, RETRY, RETRY};
    struct Script t = {timeout, sizeof timeout/sizeof *timeout, 0};
    struct Script e = {error, sizeof error/sizeof *error, 0};
    struct Script f = {early_eof, sizeof early_eof/sizeof *early_eof, 0};
    struct Script b = {stalled, sizeof stalled/sizeof *stalled, 0};
    unsigned char before[] = {out[0],out[1]};
    if (run(scripted, &t, out, &closed) != EXPIRED || closed != 4 ||
        run(scripted, &e, out, &closed) != FAILED || closed != 6 ||
        run(scripted, &f, out, &closed) != FAILED || closed != 8 ||
        run(scripted, &b, out, &closed) != BUDGET || closed != 10 ||
        out[0] != before[0] || out[1] != before[1]) return 2;
    printf("actual=%.2s timeout=1 error=1 short_eof=1 budget=1 closed=%u\n",
           (char *)out, closed);
    return 0;
}
```

**Predict before running:** Predict the result after the actual exchange and each scripted failure. How many descriptors must be closed?

Output:

```text
actual=OK timeout=1 error=1 short_eof=1 budget=1 closed=10
```

The real adapter uses poll and one-byte read/write requests. The scripted adapter returns designed outcomes instead of calling poll/read/write. Each run creates its own socketpair and the same owner closes both descriptors, including failed or expired runs. The real exchange returns the published result; each scripted failure leaves it unchanged. Five runs close ten acquired descriptors total. The timeouts and error sequences are controlled fixture evidence, not observed backpressure rates.

**Bounded lifecycle outcome table**

| Event | Offset or decision | Published output |
| --- | --- | --- |
| PROGRESS | Advance by returned count | Unchanged until verified EOF |
| RETRY | Retain offsets; consume attempt | Unchanged |
| TIMEOUT / ERROR | Terminate and clean up | Previous result |
| EOF with incomplete frame | Reject and clean up | Previous result |
| Complete frame + EOF + cleanup | Return OK | Whole new result |
| Attempt budget exhausted | Terminate and clean up | Previous result |

**Watch for:** Do not restart an unbounded timeout after each interruption or report completion from a partially received frame. Release only acquired descriptors; do not retry close blindly. On real multi-peer designs use an application deadline, a deliberate SIGPIPE policy and a more general framed reader.

**Check:** The header and first payload byte arrive, then the readiness wait expires. What is the valid result?

1. Publish the partial payload as success
2. Retry without limit until more bytes arrive
3. Report timeout, retain earlier complete output and clean up

<details><summary>Answer</summary>

Report timeout, retain earlier complete output and clean up. The candidate is incomplete; the owner releases resources no matter how the transfer ends.

</details>

**Try:** Edit the example in Browser Linux.  Change the wire literal {2,'O','K'} to {2,'N','O'}. Predict actual=NO and all failure flags and closed=10 unchanged. In Browser Linux edit native/examples/os-ipc-3/main.c and run make example EXAMPLE=os-ipc-3 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: poll (included in the explanation above) — Course contract, not a bundled poll manual: poll reports descriptors with events, zero on timeout or -1 with errno. Inspect revents bits; drain readable bytes before treating read returning zero as EOF. A positive timeout is a requested wait in milliseconds, not a real-time promise.
- Course notes: fcntl (included in the explanation above) — Course contract, not a bundled fcntl manual: check F_GETFL against -1, preserve other status flags by ORing O_NONBLOCK, then check F_SETFL. EAGAIN or EWOULDBLOCK on a nonblocking read is not EOF.
- Course notes: shutdown (included in the explanation above) — Course contract, not a bundled shutdown manual: SHUT_WR ends sending, not reception. Consume queued bytes before read EOF. Check EPIPE with a deliberate SIGPIPE policy; shutdown does not close a descriptor.

**Optional further reading (internet required):**

- [POSIX readiness: poll](https://pubs.opengroup.org/onlinepubs/9799919799/functions/poll.html)
- [POSIX descriptor status: fcntl](https://pubs.opengroup.org/onlinepubs/9799919799/functions/fcntl.html)
- [POSIX directional shutdown: shutdown](https://pubs.opengroup.org/onlinepubs/9799919799/functions/shutdown.html)

Native source: `native/examples/os-ipc-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-ipc-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

