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
