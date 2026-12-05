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
