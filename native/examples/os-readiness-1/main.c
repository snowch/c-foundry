#define _POSIX_C_SOURCE 200809L
#include <poll.h>
#include <stdio.h>
#include <unistd.h>

int main(void) {
    int p[2];
    if (pipe(p) == -1) return 1;
    int rc = 2;
    int writer = p[1];
    struct pollfd watch = { .fd = p[0], .events = POLLIN };
    /* Neither endpoint has another user in this fixture. */
    int empty = poll(&watch, 1, 0) == 0;
    const char bytes[] = "C17!";
    char got[4], tail;
    if (!empty || write(writer, bytes, 4) != 4 ||
        poll(&watch, 1, 0) != 1 || !(watch.revents & POLLIN))
        goto done;
    int ready = 1;
    int closed = close(writer);
    writer = -1;
    if (closed == -1) goto done;
    /* A hangup may coexist with unread bytes. Read before reporting EOF. */
    if (poll(&watch, 1, 0) != 1 ||
        !(watch.revents & POLLIN) ||
        (watch.revents & (POLLERR | POLLNVAL)) ||
        read(p[0], got, sizeof got) != 4)
        goto done;
    if (poll(&watch, 1, 0) != 1 ||
        !(watch.revents & POLLHUP) || read(p[0], &tail, 1) != 0)
        goto done;
    printf("empty_timeout=%d ready=%d drained=%.4s eof=1\n",
           empty, ready, got);
    rc = 0;
done:
    if (writer != -1 && close(writer) == -1) rc = 3;
    if (close(p[0]) == -1) rc = 3;
    return rc;
}
