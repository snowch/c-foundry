#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

static int write_frame(int fd, const char *data, size_t size) {
    size_t done = 0;
    while (done < size) {
        ssize_t n = write(fd, data + done, size - done);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) return 0;
        done += (size_t)n;
    }
    return 1;
}
int main(void) {
    int ends[2];
    const char payload[] = "C17!";
    if (pipe(ends) == -1) return 1;
    int ok = write_frame(ends[1], payload, sizeof payload - 1);
    if (close(ends[1]) == -1 || !ok) {
        close(ends[0]);
        return 2;
    }
    char received[4], extra;
    size_t done = 0, calls = 0;
    while (done < sizeof received) {
        size_t remaining = sizeof received - done;
        size_t request = remaining < 2 ? remaining : 2;
        ssize_t n = read(ends[0], received + done, request);
        if (n < 0 && errno == EINTR) continue;
        if (n < 0) { close(ends[0]); return 3; }
        if (n == 0) { close(ends[0]); return 4; }
        done += (size_t)n;
        ++calls;
    }
    ssize_t end;
    do { end = read(ends[0], &extra, 1); } while (end < 0 && errno == EINTR);
    if (close(ends[0]) == -1 || end != 0) return 5;
    if (memcmp(received, payload, sizeof received) != 0) return 6;
    printf("bytes=%zu message=%.4s at_least_two_reads=%d eof=%d\n",
           done, received, calls >= 2, end == 0);
    return 0;
}
