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
