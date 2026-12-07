# A loopback listener and connected sockets

Complete Linux example, ready to edit and run in the browser terminal.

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
