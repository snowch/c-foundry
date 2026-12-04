# Local socketpair and directional shutdown

Complete Linux example, ready to edit and run in the browser terminal.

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

