# Chapter 42: Local streams, framing and bounded exchanges

Part 8: Concurrency in C. Teaching baseline: C17.

Build a bounded frame protocol above ordered bytes, then use actual local socketpair endpoints and explicit half-close. The last lesson combines the readiness checks and ownership rules into a finite exchange. The decoder is ISO C; the actual local socket operations require POSIX, not the inline compiler sandbox. There is no external network or service.

## Outcomes

- Decode split and coalesced frames, enforce explicit size and frame-count limits, and recognize incomplete EOF.
- Observe actual full-duplex local stream and directional shutdown without assuming message boundaries.
- Track partial progress, bounded attempts and cleanup; publish complete validated output only.

## 42.1 Bounded byte frame decoding

Define frames above a byte stream; publish a frame only when its declared bytes are complete.

Also editable and runnable inline in the browser course. This decoder uses only ISO C. The socketpair lesson uses POSIX and requires Browser Linux or native POSIX.

Build on [retained partial progress](https://snowch.github.io/c-foundry/#/chapter/os-readiness/2). Our intentionally small protocol encodes one unsigned length byte (1–16) followed by precisely that many payload bytes. Zero and lengths above 16 are rejected before copying payload. It accepts at most two complete frames in this fixed-size result object. The Decoder separates a pending Frame, count of completed frames, a body flag and a used offset. feed receives a pointer and explicit byte count and processes only those bytes; no C-string sentinel is used. The pending bytes are owned by the decoder, not borrowed from the caller input. Complete frames are copied into stable slots. At EOF, end checks that no malformed header or unfinished payload remains. A truncated later frame must never overwrite an earlier complete frame. This regular ISO C17 example also runs inline; unlike the next two, it does not open a POSIX descriptor.

### main.c

```c
#include <stdio.h>
#include <string.h>

enum { LIMIT = 16, FRAMES = 2 };
struct Frame { size_t length; unsigned char data[LIMIT]; };
struct Decoder {
    struct Frame frames[FRAMES], pending;
    size_t count, used;
    int body, failed;
};

/* Zero-length frames are rejected by this protocol. */
static int feed(struct Decoder *d, const unsigned char *in, size_t n) {
    if (d->failed) return 0;
    for (size_t i = 0; i < n; ++i) {
        if (!d->body) {
            if (!in[i] || in[i] > LIMIT || d->count == FRAMES) {
                d->failed = 1;
                return 0;
            }
            d->pending.length = in[i];
            d->used = 0;
            d->body = 1;
        } else {
            d->pending.data[d->used++] = in[i];
            if (d->used == d->pending.length) {
                d->frames[d->count++] = d->pending;
                d->body = 0;
            }
        }
    }
    return 1;
}
static int end(const struct Decoder *d) {
    return !d->failed && !d->body;
}

int main(void) {
    const unsigned char stream[] = {4,'C','1','7','!',2,'O','K'};
    struct Decoder split = { .count = 0 }, together = { .count = 0 };
    if (!feed(&split, stream, 1) || split.count ||
        !feed(&split, stream+1, 2) || split.count || end(&split) ||
        !feed(&split, stream+3, sizeof stream-3) || !end(&split) ||
        !feed(&together, stream, sizeof stream) || !end(&together) ||
        split.count != 2 || together.count != 2) return 1;
    for (size_t i = 0; i < split.count; ++i)
        if (split.frames[i].length != together.frames[i].length ||
            memcmp(split.frames[i].data, together.frames[i].data,
                   split.frames[i].length)) return 2;

    const unsigned char maximum[] = {16,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15};
    const unsigned char bad[] = {17}, zero[] = {0}, partial[] = {3,'X'};
    struct Decoder bounds = { .count = 0 }, empty = { .count = 0 }, short_frame = { .count = 0 };
    if (!feed(&bounds, maximum, sizeof maximum) || !end(&bounds) ||
        bounds.frames[0].length != 16 ||
        memcmp(bounds.frames[0].data, maximum+1, 16) ||
        feed(&bounds, bad, 1) || end(&bounds) || bounds.count != 1 ||
        memcmp(bounds.frames[0].data, maximum+1, 16) ||
        feed(&empty, zero, 1) || end(&empty) ||
        !feed(&short_frame, stream, 5) ||
        !feed(&short_frame, partial, sizeof partial) ||
        end(&short_frame) || short_frame.count != 1 ||
        memcmp(short_frame.frames[0].data, stream+1, 4)) return 3;

    printf("frames=%.*s,%.*s max16=1 zero_rejected=1 overlong=1 truncated=1\n",
           (int)split.frames[0].length, (char *)split.frames[0].data,
           (int)split.frames[1].length, (char *)split.frames[1].data);
    return 0;
}
```

**Predict before running:** Predict every state after input chunks [4], [C,1], [7,!,2,O,K]. When does count increment?

Output:

```text
frames=C17!,OK max16=1 zero_rejected=1 overlong=1 truncated=1
```

The first feed supplies only the length, the second only two payload bytes, and the third completes the first frame and delivers the second. Feeding all eight bytes at once yields equal frames. Independent boundary checks include a binary payload containing zero at length 16, invalid headers and a truncated second frame. The final printf is display only for the chosen printable fixture; arbitrary binary payloads are compared with explicit lengths and memcmp.

**Frame decoder state by chunk**

| Consumed input | Pending bytes | Published count |
| --- | --- | --- |
| 4 | 0 of 4 | 0 |
| C 1 | 2 of 4 | 0 |
| 7 ! | None | 1 |
| 2 O K | None | 2 |
| EOF | None | 2; valid boundary |

**Watch for:** Do not assume one read equals one message. Never copy a payload until its length and available buffer are validated. EOF between frames is valid; EOF in a frame is incomplete, not a shorter successful message.

**Check:** The second frame’s header is 3, but only one payload byte arrives before EOF. What survives?

1. An automatically shortened second frame
2. The earlier complete frame only; end reports incomplete
3. No previously published frames

<details><summary>Answer</summary>

The earlier complete frame only; end reports incomplete. The pending slot never becomes complete, so the earlier complete slot is not changed.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/os-ipc/1). Change the stream literal to {4,'C','2','3','?',2,'N','O'}. Predict frames=C23?,NO and the same four boundary flags. For the inline run edit the source editor; for chapter practice also transfer that edit to Linux. In Browser Linux edit native/examples/os-ipc-1/main.c and run make example EXAMPLE=os-ipc-1 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

Native source: `native/examples/os-ipc-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-ipc-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 42.2 Local socketpair and directional shutdown

Use the same framing rule on a real connected local stream and distinguish the two directions.

POSIX socketpair(AF_UNIX, SOCK_STREAM, 0, s) creates two already connected local stream endpoints without a listener, network address or external service. They carry ordered bytes, not message boundaries. This fixture writes eight known bytes into an empty socket, treats unexpected short writes as failure, and shuts down the sending half with shutdown(s[0], SHUT_WR). Unlike close, SHUT_WR ends sending while leaving reception available. The peer requests at most three bytes at a time, keeping decoder state across whatever positive counts it receives. Read returning zero means the other sending half is finished after buffered bytes drain. The peer then sends a one-byte reply and half-closes in the other direction. A write after the local sending half shuts down returns EPIPE; the program temporarily ignores SIGPIPE so it can observe that error instead of default termination. Restore its previous disposition on cleanup. These are actual POSIX calls with no external connection or schedule assumptions.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <sys/socket.h>
#include <unistd.h>

enum { LIMIT = 16, FRAMES = 2 };
struct Frame { size_t length; unsigned char data[LIMIT]; };
struct Decoder {
    struct Frame frames[FRAMES], pending;
    size_t count, used;
    int body, failed;
};

/* Zero-length frames are rejected by this protocol. */
static int feed(struct Decoder *d, const unsigned char *in, size_t n) {
    if (d->failed) return 0;
    for (size_t i = 0; i < n; ++i) {
        if (!d->body) {
            if (!in[i] || in[i] > LIMIT || d->count == FRAMES) {
                d->failed = 1;
                return 0;
            }
            d->pending.length = in[i];
            d->used = 0;
            d->body = 1;
        } else {
            d->pending.data[d->used++] = in[i];
            if (d->used == d->pending.length) {
                d->frames[d->count++] = d->pending;
                d->body = 0;
            }
        }
    }
    return 1;
}
static int end(const struct Decoder *d) {
    return !d->failed && !d->body;
}

int main(void) {
    int s[2], rc = 2;
    struct sigaction ignore = { .sa_flags = 0 }, previous;
    ignore.sa_handler = SIG_IGN;
    if (sigemptyset(&ignore.sa_mask) == -1 ||
        sigaction(SIGPIPE, &ignore, &previous) == -1) return 1;
    if (socketpair(AF_UNIX, SOCK_STREAM, 0, s) == -1) {
        sigaction(SIGPIPE, &previous, NULL);
        return 1;
    }
    const unsigned char stream[] = {4,'C','1','7','!',2,'O','K'};
    if (write(s[0], stream, sizeof stream) != (ssize_t)sizeof stream ||
        shutdown(s[0], SHUT_WR) == -1) goto done;
    struct Decoder d = { .count = 0 };
    unsigned char buf[3];
    int eof = 0;
    for (unsigned i = 0; i < 16; ++i) {
        ssize_t n = read(s[1], buf, sizeof buf);
        if (n == -1 && errno == EINTR) continue;
        if (n < 0) goto done;
        if (n == 0) { eof = end(&d); break; }
        if (!feed(&d, buf, (size_t)n)) goto done;
    }
    if (!eof || d.count != 2) goto done;
    /* Peer can still send the response after seeing request EOF. */
    if (write(s[1], "Y", 1) != 1 || shutdown(s[1], SHUT_WR) == -1 ||
        read(s[0], buf, 1) != 1 || buf[0] != 'Y' ||
        read(s[0], buf, 1) != 0) goto done;
    /* The local sending half is shut down: EPIPE without termination. */
    ssize_t failed = write(s[0], "N", 1);
    if (failed != -1 || errno != EPIPE) goto done;
    printf("frames=%.*s,%.*s request_eof=1 reply=Y reply_eof=1 epipe=1\n",
           (int)d.frames[0].length, (char *)d.frames[0].data,
           (int)d.frames[1].length, (char *)d.frames[1].data);
    rc = 0;
done:
    if (close(s[0]) == -1) rc = 3;
    if (close(s[1]) == -1) rc = 3;
    if (sigaction(SIGPIPE, &previous, NULL) == -1) rc = 3;
    return rc;
}
```

**Predict before running:** Predict the two decoded frames, whether the peer can reply after request EOF, and the post-shutdown write result.

Output:

```text
frames=C17!,OK request_eof=1 reply=Y reply_eof=1 epipe=1
```

The defined C decoder is the same mechanism as lesson 1; it receives bounded chunks from a real local socket this time. The loop limits attempts including interruptions. After draining request EOF, the other direction still works. The fixture checks known reply bytes, reply EOF and EPIPE and closes both endpoints. No exact read chunk sizes or cross-process scheduling are assumed.

**Half-close preserves the opposite direction**

| Stage | A → B | B → A |
| --- | --- | --- |
| Connected | Frame bytes | Open |
| A SHUT_WR | Drain then EOF | Open |
| B reply | Ended | Y |
| B SHUT_WR | Ended | Drain then EOF |
| A write attempt | EPIPE (SIGPIPE ignored here) | Ended |

**Watch for:** Do not model a stream as packets corresponding to writes, or assume half-close releases the descriptor. A write can raise SIGPIPE; check the error after adopting a deliberate signal policy. The fixture is not a network service.

**Check:** After endpoint A uses SHUT_WR, what is true?

1. A may still read replies from B until that direction ends
2. A has already closed its descriptor
3. All bytes queued for B are discarded

<details><summary>Answer</summary>

A may still read replies from B until that direction ends. Shutdown affects a direction; close releases the descriptor. The other endpoint can still send a reply.

</details>

**Try:** Edit the example in Browser Linux.  Make the same stream literal change as in lesson 1, then predict frames=C23?,NO with all reply and EOF flags unchanged. In Browser Linux edit native/examples/os-ipc-2/main.c and run make example EXAMPLE=os-ipc-2 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: shutdown (included in the explanation above) — Course contract, not a bundled shutdown manual: SHUT_WR ends sending, not reception. Consume queued bytes before read EOF. Check EPIPE with a deliberate SIGPIPE policy; shutdown does not close a descriptor.
- Course notes: socketpair (included in the explanation above) — Course contract, not a bundled socketpair manual: AF_UNIX with SOCK_STREAM creates two connected local stream endpoints. Bytes are ordered, not framed. Close both acquired descriptors; the example has no listener or external connection.

**Optional further reading (internet required):**

- [POSIX directional shutdown: shutdown](https://pubs.opengroup.org/onlinepubs/9799919799/functions/shutdown.html)
- [POSIX local streams: socketpair](https://pubs.opengroup.org/onlinepubs/9799919799/functions/socketpair.html)

**Use the documentation (optional):** Does SHUT_WR release the descriptor or prevent reading a reply?

<details><summary>Compare your answer</summary>

No. It ends sending; the reverse direction may still deliver bytes until its own EOF.

</details>

Native source: `native/examples/os-ipc-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-ipc-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## Build it yourself

Carry one framing contract through portable and actual local-stream examples.

1. Change both stream literals in lessons 1 and 2 to the eight-byte C23?,NO fixture, keeping lengths 4 and 2. Compare both complete outputs and boundary flags. Inline drafts and Linux source drafts are separate: copy the edited literal into the Linux editor for lesson 1 too.
2. Change the lesson 3 two-byte payload to NO. Compare the actual result and all deterministic failure flags.
3. Run the edited checker after transferring all three edits. The separate maintainer mutation audit requires pristine starters; do not run it on edited work or restore over your drafts.
4. Explain why a partly read frame cannot be published and why half-close is not descriptor cleanup.

### Check your work

- Length 0 and 17 are rejected before payload; length 16 accepts binary bytes.
- Check actual EOF in both directions and EPIPE without default signal termination.
- Timeout, error, early EOF and exhausted attempts must retain the earlier complete result and close acquired descriptors.

Audit command (checks the documented portable target, not every extension):

```sh
python3 tools/check_os_e24.py --compiler gcc --chapter ipc --learner-edited
```

Chapter workspace command: `make chapter CHAPTER=os-ipc`.

Generated from dist/part8.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/os-ipc
