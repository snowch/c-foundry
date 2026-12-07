# Framed bytes over loopback TCP

Complete Linux example, ready to edit and run in the browser terminal.

## 44.2 Framed bytes over loopback TCP

Apply the same bounded binary frame decoder to a real loopback TCP byte stream.

Reuse the [E2 frame contract](https://snowch.github.io/c-foundry/#/chapter/os-ipc/1) rather than inventing a new message rule. frame.h extracts its exact portable Decoder, feed and end functions unchanged; the small header wrapper makes that code reusable. Our teaching protocol still allows one length byte 1–16 and at most two complete frames; zero is rejected. Two maximum frames account for 34 wire bytes. The POSIX adapter is separate in local.c and framed.h: write in requests of at most two bytes, retaining sent offset on positive results, and read at most three bytes into temporary storage. poll requests a finite 100ms wait per attempt; interruptions, EAGAIN/EWOULDBLOCK consume attempts, positive counts alone advance offsets, zero read is EOF, zero write fails. The reader has a finite frame-loop limit even if only one byte arrives per positive call. These are attempt and request bounds, not a real-time promise. TCP orders bytes but preserves neither write grouping nor application frames. Shutdown of one sending half permits the peer to drain requests to EOF and still reply in the opposite direction. No actual packet trace or timing claim is made. The portable decoder remains portable, but these complete examples use POSIX socket operations.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include "framed.h"
#include <stdio.h>
#include <sys/socket.h>

int main(void) {
    struct Local link;
    unsigned closed = 0;
    struct Decoder request = { .count = 0 }, reply = { .count = 0 };
    const unsigned char wire[] = {4,'C','1','7','!',2,'O','K'};
    const unsigned char response[] = {1,'Y'};
    int ok = local_open(&link);
    if (ok) {
        ok = local_stop(&link, &closed) &&
             local_write(link.client, wire, sizeof wire) &&
             shutdown(link.client, SHUT_WR) == 0 &&
             receive_frames(link.peer, &request) == BOUNDARY_OK &&
             request.count == 2;
    }
    if (ok) {
        /* Request EOF does not prevent sending the reply. */
        ok = local_write(link.peer, response, sizeof response) &&
             shutdown(link.peer, SHUT_WR) == 0 &&
             receive_frames(link.client, &reply) == BOUNDARY_OK &&
             reply.count == 1 && reply.frames[0].length == 1;
    }
    if (!local_close(&link, &closed)) ok = 0;
    if (!ok || closed != 3) return 1;
    printf("frames=%.*s,%.*s request_eof=1 reply=%c reply_eof=1 closed=%u\n",
           (int)request.frames[0].length, (char *)request.frames[0].data,
           (int)request.frames[1].length, (char *)request.frames[1].data,
           (char)reply.frames[0].data[0], closed);
    return 0;
}
```

### local.h

```c
#ifndef LOCAL_H
#define LOCAL_H

#include <signal.h>
#include <stddef.h>
#include <stdint.h>

/* One listener, one client, one accepted socket, all fixture-owned. */
struct Local {
    int listener, client, peer;
    uint16_t port;
    int pipe_policy;
    struct sigaction previous;
};

enum Io { IO_BYTES, IO_EOF, IO_TIMEOUT, IO_ERROR, IO_BUDGET };
struct ReadResult { enum Io status; size_t count; };

/* Call local_close after any local_open result, even partial acquisition. */
int local_open(struct Local *link);
int local_stop(struct Local *link, unsigned *closed);
int local_close(struct Local *link, unsigned *closed);
int local_write(int fd, const unsigned char *bytes, size_t n);
struct ReadResult local_read(int fd, unsigned char *bytes, size_t capacity);

#endif
```

### local.c

```c
#define _POSIX_C_SOURCE 200809L
#include "local.h"
#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <poll.h>
#include <sys/socket.h>
#include <unistd.h>

enum Wait { READY, RETRY, TIMED_OUT, WAIT_ERROR };

static enum Wait wait_once(int fd, short events, short *bits) {
    struct pollfd p = { .fd = fd, .events = events };
    int r = poll(&p, 1, 100);
    if (r < 0) return errno == EINTR ? RETRY : WAIT_ERROR;
    if (!r) return TIMED_OUT;
    if (p.revents & POLLNVAL) return WAIT_ERROR;
    *bits = p.revents;
    return READY;
}
static int nonblocking(int fd) {
    int flags = fcntl(fd, F_GETFL);
    return flags != -1 && fcntl(fd, F_SETFL, flags | O_NONBLOCK) == 0;
}
static int loopback(const struct sockaddr_in *a, socklen_t n) {
    return n == sizeof *a && a->sin_family == AF_INET &&
           a->sin_addr.s_addr == htonl(INADDR_LOOPBACK) && a->sin_port != 0;
}

int local_open(struct Local *link) {
    *link = (struct Local){ .listener = -1, .client = -1, .peer = -1 };
    /* This single-owner fixture can temporarily ignore SIGPIPE. */
    struct sigaction ignore = { .sa_flags = 0 };
    ignore.sa_handler = SIG_IGN;
    if (sigemptyset(&ignore.sa_mask) == -1 ||
        sigaction(SIGPIPE, &ignore, &link->previous) == -1) return 0;
    link->pipe_policy = 1;

    link->listener = socket(AF_INET, SOCK_STREAM, 0);
    if (link->listener == -1 || !nonblocking(link->listener)) return 0;
    struct sockaddr_in address = {
        .sin_family = AF_INET, .sin_port = htons(0),
        .sin_addr = { .s_addr = htonl(INADDR_LOOPBACK) }
    };
    if (bind(link->listener, (const struct sockaddr *)&address,
             sizeof address) == -1 || listen(link->listener, 1) == -1)
        return 0;
    socklen_t length = sizeof address;
    if (getsockname(link->listener, (struct sockaddr *)&address, &length) == -1 ||
        !loopback(&address, length)) return 0;
    link->port = ntohs(address.sin_port);

    link->client = socket(AF_INET, SOCK_STREAM, 0);
    if (link->client == -1 || !nonblocking(link->client)) return 0;
    /* Connect only to the address just obtained from our own listener. */
    if (connect(link->client, (const struct sockaddr *)&address,
                sizeof address) == -1) {
        if (errno != EINPROGRESS) return 0;
        int connected = 0;
        for (unsigned i = 0; i < 8; ++i) {
            short bits;
            enum Wait w = wait_once(link->client, POLLOUT, &bits);
            if (w == RETRY) continue;
            if (w != READY || !(bits & (POLLOUT | POLLERR | POLLHUP))) return 0;
            int error;
            socklen_t n = sizeof error;
            if (getsockopt(link->client, SOL_SOCKET, SO_ERROR, &error, &n) == -1 ||
                n != sizeof error || error != 0) return 0;
            connected = 1;
            break;
        }
        if (!connected) return 0;
    }
    struct sockaddr_in origin;
    socklen_t origin_length = sizeof origin;
    if (getsockname(link->client, (struct sockaddr *)&origin, &origin_length) == -1 ||
        !loopback(&origin, origin_length)) return 0;
    for (unsigned i = 0; i < 8; ++i) {
        short bits;
        enum Wait w = wait_once(link->listener, POLLIN, &bits);
        if (w == RETRY) continue;
        if (w != READY || !(bits & POLLIN) || (bits & POLLERR)) return 0;
        struct sockaddr_in from;
        socklen_t n = sizeof from;
        link->peer = accept(link->listener, (struct sockaddr *)&from, &n);
        if (link->peer == -1) {
            if (errno == EINTR || errno == EAGAIN || errno == EWOULDBLOCK)
                continue;
            return 0;
        }
        /* accept creates a new descriptor; do not assume flag inheritance. */
        if (!loopback(&from, n) || from.sin_port != origin.sin_port ||
            !nonblocking(link->peer)) return 0;
        return 1;
    }
    return 0;
}

static int release(int *slot, unsigned *closed) {
    if (*slot == -1) return 1;
    int fd = *slot;
    *slot = -1;
    if (close(fd) == -1) return 0; /* Report error; do not blindly retry close. */
    ++*closed;
    return 1;
}
int local_stop(struct Local *link, unsigned *closed) {
    return release(&link->listener, closed);
}
int local_close(struct Local *link, unsigned *closed) {
    int ok = local_stop(link, closed);
    if (!release(&link->client, closed)) ok = 0;
    if (!release(&link->peer, closed)) ok = 0;
    if (link->pipe_policy) {
        link->pipe_policy = 0;
        if (sigaction(SIGPIPE, &link->previous, NULL) == -1) ok = 0;
    }
    return ok;
}

/* This teaching fixture sends at most 34 bytes, in requests of at most two. */
int local_write(int fd, const unsigned char *bytes, size_t n) {
    if (!n || n > 34) return 0;
    size_t sent = 0;
    for (unsigned i = 0; i < 64 && sent < n; ++i) {
        short bits;
        enum Wait w = wait_once(fd, POLLOUT, &bits);
        if (w == RETRY) continue;
        if (w != READY || !(bits & POLLOUT) ||
            (bits & (POLLERR | POLLHUP))) return 0;
        size_t request = n - sent < 2 ? n - sent : 2;
        ssize_t count = write(fd, bytes + sent, request);
        if (count > 0) sent += (size_t)count;
        else if (count == 0 ||
                 (errno != EINTR && errno != EAGAIN && errno != EWOULDBLOCK))
            return 0;
    }
    return sent == n;
}

struct ReadResult local_read(int fd, unsigned char *bytes, size_t capacity) {
    if (!capacity || capacity > 3) return (struct ReadResult){ IO_ERROR, 0 };
    for (unsigned i = 0; i < 8; ++i) {
        short bits;
        enum Wait w = wait_once(fd, POLLIN, &bits);
        if (w == RETRY) continue;
        if (w == TIMED_OUT) return (struct ReadResult){ IO_TIMEOUT, 0 };
        if (w != READY || !(bits & (POLLIN | POLLHUP)) || (bits & POLLERR))
            return (struct ReadResult){ IO_ERROR, 0 };
        ssize_t count = read(fd, bytes, capacity);
        if (count > 0) return (struct ReadResult){ IO_BYTES, (size_t)count };
        if (!count) return (struct ReadResult){ IO_EOF, 0 };
        if (errno != EINTR && errno != EAGAIN && errno != EWOULDBLOCK)
            return (struct ReadResult){ IO_ERROR, 0 };
    }
    return (struct ReadResult){ IO_BUDGET, 0 };
}
```

### frame.h

```c
#ifndef FRAME_H
#define FRAME_H

#include <stddef.h>

/* Extracted unchanged from os-ipc/1; only the header wrapper is new. */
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

#endif
```

### framed.h

```c
#ifndef FRAMED_H
#define FRAMED_H

#include "local.h"
#include "frame.h"

enum Boundary { BOUNDARY_OK, INVALID_FRAME, INCOMPLETE, TRANSFER_ERROR, LIMIT_REACHED };

static enum Boundary receive_frames(int fd, struct Decoder *d) {
    unsigned char bytes[3];
    /* At most 34 wire bytes (two maximum frames), plus EOF or rejection. */
    for (unsigned i = 0; i < 35; ++i) {
        struct ReadResult read = local_read(fd, bytes, sizeof bytes);
        if (read.status == IO_BYTES) {
            if (!feed(d, bytes, read.count)) return INVALID_FRAME;
        } else if (read.status == IO_EOF) {
            return end(d) ? BOUNDARY_OK : INCOMPLETE;
        } else return TRANSFER_ERROR;
    }
    return LIMIT_REACHED;
}
#endif
```

**Predict before running:** Predict the two decoded request payloads and the reply, even if the reads split header and body differently. Identify when each frame is published.

Output:

```text
frames=C17!,OK request_eof=1 reply=Y reply_eof=1 closed=3
```

The first wire contains 4 followed by C17!, then 2 followed by OK. local_write advances by returned positive counts; a failed write is not a rollback. receive_frames feeds each positive read count into the earlier decoder and distinguishes invalid headers, incomplete EOF and a clean boundary. local_read reports IO_TIMEOUT, IO_BUDGET and IO_ERROR separately; the framed adapter deliberately groups those into TRANSFER_ERROR. Its own exhausted frame-loop bound is LIMIT_REACHED. No exact receive split is expected. After the request half-close and boundary EOF, the peer sends a separate one-byte payload frame Y, half-closes, and the client drains that direction to EOF. Both published frame arrays own copies. All descriptors close after the bounded exchange, and output is printed only after successful cleanup.

**TCP bytes and frame boundaries**

| Observation | Pending/published | Act |
| --- | --- | --- |
| Header 4 | Pending length 4; count 0 | Retain decoder state |
| Partial payload | Pending bytes only | Advance by actual positive counts |
| Last byte of first frame | Owned frame 1 | Publish complete copy |
| Header 2 + payload OK | Owned frames 1 and 2 | Continue to boundary EOF |
| Request EOF | Clean boundary | Reply in opposite direction |
| Reply EOF | Clean boundary | Close both connected descriptors |

**Watch for:** Do not assume bytes written together are read together, that readiness guarantees a complete frame, or that a failed send undoes earlier bytes. Keep the prior explicit one-byte protocol limits; a future TinyDB service needs its own stated length header and transport capacity, not silently widened arrays.

**Check:** If a read returns only the length byte of a four-byte frame, what should the decoder publish?

1. The empty payload as a complete message
2. Nothing yet; retain the validated length and wait for the payload
3. A frame of length one because the read returned one byte

<details><summary>Answer</summary>

Nothing yet; retain the validated length and wait for the payload. The read count is an observed byte transfer, not the protocol payload length. The prior decoder retains partial state until the full declared payload arrives.

</details>

**Try:** Edit the example in Browser Linux.  Change the request wire literal to {4,'C','2','3','?',2,'N','O'}. Predict frames=C23?,NO with the same reply and cleanup flags. In Browser Linux edit native/examples/os-loopback-2/main.c and run make example EXAMPLE=os-loopback-2 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: poll (included in the explanation above) — Course contract, not a bundled poll manual: poll reports descriptors with events, zero on timeout or -1 with errno. Inspect revents bits; drain readable bytes before treating read returning zero as EOF. A positive timeout is a requested wait in milliseconds, not a real-time promise.
- Course notes: shutdown (included in the explanation above) — Course contract, not a bundled shutdown manual: SHUT_WR ends sending, not reception. Consume queued bytes before read EOF. Check EPIPE with a deliberate SIGPIPE policy; shutdown does not close a descriptor.

**Optional further reading (internet required):**

- [POSIX readiness: poll](https://pubs.opengroup.org/onlinepubs/9799919799/functions/poll.html)
- [POSIX directional shutdown: shutdown](https://pubs.opengroup.org/onlinepubs/9799919799/functions/shutdown.html)

Native source: `native/examples/os-loopback-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-loopback-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.
