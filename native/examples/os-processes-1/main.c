#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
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
    int ends[2], private_value = 3, status;
    const char payload[] = "C17!";
    if (pipe(ends) == -1) return 1;
    pid_t child = fork();
    if (child == -1) {
        close(ends[0]); close(ends[1]);
        return 2;
    }
    if (child == 0) {
        close(ends[0]);
        private_value = 8;
        int ok = write_frame(ends[1], payload, sizeof payload - 1);
        close(ends[1]);
        _exit(ok && private_value == 8 ? 7 : 4);
    }
    close(ends[1]);
    char received[5] = {0};
    size_t done = 0;
    int ok = 1;
    while (done < sizeof received) {
        ssize_t n = read(ends[0], received + done, sizeof received - done);
        if (n < 0 && errno == EINTR) continue;
        if (n < 0) { ok = 0; break; }
        if (n == 0) break;
        done += (size_t)n;
    }
    close(ends[0]);
    pid_t waited;
    do { waited = waitpid(child, &status, 0); } while (waited == -1 && errno == EINTR);
    if (waited != child || !WIFEXITED(status)) return 3;
    if (!ok || done != 4 || memcmp(received, payload, 4) != 0) return 4;
    printf("parent=%d bytes=%zu message=%.4s child_status=%d\n",
           private_value, done, received, WEXITSTATUS(status));
    return 0;
}
