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
