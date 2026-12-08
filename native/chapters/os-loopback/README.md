# Chapter 44: IPv4 loopback TCP connections and framing

Part 8: Concurrency in C. Teaching baseline: C17.

Bridge local IPC to actual IPv4 loopback TCP before a later local database service. Reuse the earlier bounded frame contract above connected streams; discover an OS-assigned port, own every descriptor and stop admission. These fixed single-owner local fixtures use real POSIX operations in Browser Linux or supported native POSIX with loopback permitted; no outside connection, general server, network benchmark or production service is involved. The earlier portable decoder can run in the inline Wasm/ISO C sandbox, but the actual sockets require supported POSIX/Linux APIs. Windows Winsock and other host-specific socket interfaces need their own adapter; a Linux result does not establish support on every host.

## Outcomes

- Distinguish listener, client and accepted socket; discover an OS-assigned loopback port and verify pending connect completion.
- Reuse the earlier bounded binary decoder with explicit readiness/positive byte counts and half-close in each direction.
- Reject truncated EOF without losing earlier complete frames and release exactly acquired sockets under bounded success or failure.

## 44.1 A loopback listener and connected sockets

Create one connected IPv4 loopback pair, discover the assigned port and stop admission.

After [local socketpair streams](https://snowch.github.io/c-foundry/#/chapter/os-ipc/2), connect two IPv4 sockets on the same machine. Unlike socketpair, socket creates an endpoint before it is connected. This fixture binds AF_INET/SOCK_STREAM only to the fixed loopback address (127.0.0.1): no external address, no wildcard binding and no configurable target. Port zero asks the OS to allocate an available local port; getsockname returns that actual nonzero port. htons and htonl encode 16- and 32-bit values in network byte order; ntohs returns the host-order port for our state. listen makes the bound descriptor a listener; its backlog is not a promise about how many users can connect. Our fixture accepts at most one connected descriptor and succeeds only for its own verified client. A different local peer causes failure and cleanup. Reuse the earlier [nonblocking flags and bounded retries](https://snowch.github.io/c-foundry/#/chapter/os-readiness/2): make the listener and client nonblocking, preserving their previous flags. connect may complete immediately or report EINPROGRESS; wait for completion with finite poll attempts and check SO_ERROR (writable alone does not establish success). accept creates a distinct descriptor and exposes the peer address. Check that the peer is loopback and its source port matches our client's observed local port; this verifies fixture endpoint identity, not authentication. Set nonblocking on the accepted descriptor explicitly. Stop admission by closing the listener; the two connected descriptors remain live. Then send one fixed byte, obtain EOF and close the acquired endpoints. This is real local POSIX TCP in Browser Linux or a supported native POSIX system with loopback sockets permitted. The inline ISO C sandbox cannot open these sockets.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include "local.h"
#include <stdio.h>
#include <sys/socket.h>

int main(void) {
    struct Local link;
    unsigned closed = 0;
    unsigned char sent = 'Y', received = 0, extra;
    int ok = local_open(&link);
    if (ok) {
        /* Stop new admissions; the two connected descriptors remain live. */
        ok = local_stop(&link, &closed) &&
             local_write(link.client, &sent, 1) &&
             shutdown(link.client, SHUT_WR) == 0;
    }
    if (ok) {
        struct ReadResult a = local_read(link.peer, &received, 1);
        struct ReadResult b = local_read(link.peer, &extra, 1);
        ok = a.status == IO_BYTES && a.count == 1 && b.status == IO_EOF;
    }
    if (!local_close(&link, &closed)) ok = 0;
    if (!ok || closed != 3 || !link.port) return 1;
    printf("loopback=1 assigned_port=1 accepted=1 byte=%c closed=%u\n",
           (char)received, closed);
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

**Predict before running:** Predict which three descriptors are acquired, which descriptor stops admission, and whether the byte can still be read afterward. The actual port is not a predictable literal.

Output:

```text
loopback=1 assigned_port=1 accepted=1 byte=Y closed=3
```

local.h declares a small ownership and I/O interface; local.c contains the socket operations, and main.c composes the one-byte fixture. local_open initializes every slot to -1 before acquiring, checks actual returns and reports failure without claiming success. Revisit [signal dispositions](https://snowch.github.io/c-foundry/#/chapter/os-readiness/3): it temporarily installs a deliberate SIGPIPE policy, saved and restored by the same owner (no concurrent users of this policy). The OS-assigned port varies and is deliberately not printed. The accepted descriptor is checked against the actual client address and source port; a mismatch fails this fixture rather than treating every loopback peer as trusted. local_stop releases only the listening socket. After the client sends Y and half-closes, the accepted endpoint observes Y then a zero-byte read. local_close releases the remaining sockets, restores the prior disposition and allows success only with three successful closes. The connection does not depend on another service.

**One listener, two connected endpoints**

| Stage | Owned descriptors | Decision |
| --- | --- | --- |
| Bind loopback port zero; listen | listener | Discover assigned port |
| Connect and check completion | listener, client | Check actual SO_ERROR on pending connect |
| Accept and verify peer | listener, client, peer | Set accepted descriptor nonblocking |
| Stop admission | client, peer | Close only listener |
| Transfer and shutdown | client, peer | Read bytes then EOF |
| Release | None | Close both and restore signal policy |

**Watch for:** Do not bind to all interfaces, accept arbitrary target addresses, choose a fixed port that might be in use, or equate POLLOUT with successful connect. Check SO_ERROR. Closing the listener does not automatically close accepted connections; close only acquired descriptors and do not retry close blindly.

**Check:** What happens when the listener is closed after a successful accept?

1. The accepted socket and client remain connected until their own teardown
2. The client and accepted sockets immediately become invalid descriptors
3. The program must choose another listener port to read any bytes

<details><summary>Answer</summary>

The accepted socket and client remain connected until their own teardown. accept creates a separate connected descriptor. Closing the listener stops this fixture accepting more connections; it does not release the accepted descriptor.

</details>

**Try:** Edit the example in Browser Linux.  Change sent from Y to Z. Predict byte=Z and the same loopback, assigned-port, accepted and close checks. In Browser Linux edit native/examples/os-loopback-1/main.c and run make example EXAMPLE=os-loopback-1 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: connect (included in the explanation above) — Course contract, not a bundled connect manual: connect may return zero or -1 with EINPROGRESS on a nonblocking socket. Bounded poll waits for events; getsockopt(SOL_SOCKET, SO_ERROR) must succeed with zero error to establish pending connection success. POLLOUT alone is insufficient.
- Course notes: bind (included in the explanation above) — Course contract, not a bundled bind manual: this fixed fixture binds AF_INET/SOCK_STREAM only to INADDR_LOOPBACK in network byte order and port zero. getsockname returns the allocated port. Never substitute an external or wildcard address.
- Course notes: accept (included in the explanation above) — Course contract, not a bundled accept manual: accept returns a new connected descriptor and can report peer address. The listener is a separate descriptor; stop admission by closing it and release the accepted and client sockets individually. Do not assume accepted nonblocking flags are inherited.

**Optional further reading (internet required):**

- [POSIX nonblocking connection: connect](https://pubs.opengroup.org/onlinepubs/9799919799/functions/connect.html)
- [POSIX local IPv4 binding: bind](https://pubs.opengroup.org/onlinepubs/9799919799/functions/bind.html)
- [POSIX listener ownership: accept](https://pubs.opengroup.org/onlinepubs/9799919799/functions/accept.html)

**Use the documentation (optional):** Does POLLOUT alone establish successful nonblocking connect completion?

<details><summary>Compare your answer</summary>

No. Check getsockopt with SOL_SOCKET/SO_ERROR and require a zero socket error after the bounded readiness observation.

</details>

Native source: `native/examples/os-loopback-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-loopback-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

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

## 44.3 Incomplete EOF and bounded connection teardown

Reject incomplete EOF without losing an earlier complete frame; tear down every acquired socket.

Reuse exactly the decoder and bounded local transport from lesson 2. This time send one complete four-byte payload followed by a length-three header and only one byte of that second payload, then half-close. EOF at a complete boundary is distinct from EOF inside the declared payload. receive_frames classifies the latter INCOMPLETE; the earlier published frame is not replaced. The fixture sends a fixed rejection response N in the other direction and drains that response to EOF; it is not a database rollback, a production error protocol or an exactly-once guarantee. A different caller may choose immediate close instead. When the listener is stopped, no new admissions remain in this bounded fixture. local_close checks release of every acquired descriptor whether setup, transfer or validation fails and restores the previous SIGPIPE disposition. Controlled checker adapters exercise acquisition/cleanup failure and wrong result; actual separate local tests exercise empty-live timeout, malformed or truncated input and literal maximum frames. No sleeps, assumption of exact socket queue timing, external peer or network test are required. An actual local connection can be unavailable on a restricted host; the native test then fails honestly rather than reporting mocked success.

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
    const unsigned char partial[] = {4,'C','1','7','!',3,'X'};
    const unsigned char rejection[] = {1,'N'};
    int ok = local_open(&link);
    if (ok) {
        ok = local_stop(&link, &closed) &&
             local_write(link.client, partial, sizeof partial) &&
             shutdown(link.client, SHUT_WR) == 0 &&
             receive_frames(link.peer, &request) == INCOMPLETE &&
             request.count == 1 && request.frames[0].length == 4;
    }
    if (ok) {
        /* This fixed rejection response does not undo an earlier complete frame. */
        ok = local_write(link.peer, rejection, sizeof rejection) &&
             shutdown(link.peer, SHUT_WR) == 0 &&
             receive_frames(link.client, &reply) == BOUNDARY_OK &&
             reply.count == 1 && reply.frames[0].length == 1;
    }
    if (!local_close(&link, &closed)) ok = 0;
    if (!ok || closed != 3) return 1;
    printf("complete=%.*s frames=1 incomplete=1 reply=%c closed=%u\n",
           (int)request.frames[0].length, (char *)request.frames[0].data,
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

**Predict before running:** Predict the prior complete frame, the rejected pending length and the reply from the opposite direction. How many acquired sockets must be closed?

Output:

```text
complete=C17! frames=1 incomplete=1 reply=N closed=3
```

Read the first complete frame as owned bytes. The next header declares three bytes, but EOF arrives after a single X; the pending slot never becomes published. The fixture reports incomplete, still has C17!, and uses the open reverse sending direction to reply N. It closes the listener once and both connected sockets once. A partial acquisition or cleanup error causes failure; no normal success line is printed. The independent checker observes actual descriptor identities and closure and injects acquisition/cleanup errors in disposable fixtures.

**EOF classification and owner cleanup**

| Outcome | Published frames | Owner action |
| --- | --- | --- |
| Complete boundary EOF | All complete frames retained | Reply or close by contract |
| Incomplete length/payload EOF | Earlier complete only | Report incomplete; stop decoding |
| Invalid length or extra frame | Earlier complete only | Reject before copy; stop decoding |
| Read timeout/error/budget or frame-loop limit | Earlier complete only | Read failures group as TRANSFER_ERROR; frame-loop bound is LIMIT_REACHED |
| Setup fails after acquisition | No new complete frames | Release acquired slots only |
| Cleanup fails | No normal success line | Report failure; do not blindly retry close |

**Watch for:** Do not call incomplete EOF a shorter successful message or assume rejection reverses every earlier action. Do not keep polling forever after an error or try to recover a boundary from a malformed stream without an explicit protocol. A future database service must separate committed state from whether a response was completely delivered; this small fixture does not commit anything.

**Check:** EOF arrives inside the declared second payload. What is the valid result?

1. Publish the one arrived byte as a complete three-byte payload
2. Discard the earlier complete frame too
3. Retain the earlier complete frame, report incomplete EOF and release resources

<details><summary>Answer</summary>

Retain the earlier complete frame, report incomplete EOF and release resources. The pending frame never reached its declared length. The earlier valid copied result remains, and cleanup is required regardless of failure.

</details>

**Try:** Edit the example in Browser Linux.  Change only the first complete payload to C23? in partial, keeping the second header and one-byte truncated payload. Predict complete=C23? with frames=1, incomplete=1, reply=N and closed=3. In Browser Linux edit native/examples/os-loopback-3/main.c and run make example EXAMPLE=os-loopback-3 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: accept (included in the explanation above) — Course contract, not a bundled accept manual: accept returns a new connected descriptor and can report peer address. The listener is a separate descriptor; stop admission by closing it and release the accepted and client sockets individually. Do not assume accepted nonblocking flags are inherited.
- Course notes: shutdown (included in the explanation above) — Course contract, not a bundled shutdown manual: SHUT_WR ends sending, not reception. Consume queued bytes before read EOF. Check EPIPE with a deliberate SIGPIPE policy; shutdown does not close a descriptor.
- Course notes: poll (included in the explanation above) — Course contract, not a bundled poll manual: poll reports descriptors with events, zero on timeout or -1 with errno. Inspect revents bits; drain readable bytes before treating read returning zero as EOF. A positive timeout is a requested wait in milliseconds, not a real-time promise.

**Optional further reading (internet required):**

- [POSIX listener ownership: accept](https://pubs.opengroup.org/onlinepubs/9799919799/functions/accept.html)
- [POSIX directional shutdown: shutdown](https://pubs.opengroup.org/onlinepubs/9799919799/functions/shutdown.html)
- [POSIX readiness: poll](https://pubs.opengroup.org/onlinepubs/9799919799/functions/poll.html)

Native source: `native/examples/os-loopback-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-loopback-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Carry the same framing contract from local IPC to an actual bounded loopback connection.

1. Change the lesson 1 sent character from Y to Z and verify the actual local byte and three descriptor releases.
2. Change the lesson 2 request stream to C23?,NO, preserving its two declared lengths. Compare the frames and reverse-direction reply.
3. Change only the lesson 3 earlier complete payload to C23?, leaving the truncated second frame. Predict unchanged incomplete/rejection/cleanup flags.
4. Transfer each main.c edit into the same Browser Linux workspace and run the edited checker. Do not edit the shared headers or local.c for these literal fixtures. The separate maintainer mutation audit requires pristine files; never restore over your drafts.

### Check your work

- The listener is bound only to IPv4 loopback with an OS-assigned nonzero port. Pending connect completion uses SO_ERROR; accepted socket is distinct and checked.
- The same finite decoder publishes only complete validated frames; write/read request boundaries are not frame boundaries.
- Stop admission, distinguish EOF/error/timeout, restore signal policy and release all acquired descriptors; no automatic replay or rollback claim.

Audit command (checks the documented portable target, not every extension):

```sh
python3 tools/check_os_loopback.py --compiler gcc --learner-edited
```

Chapter workspace command: `make chapter CHAPTER=os-loopback`.

Generated from dist/part8.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/os-loopback
