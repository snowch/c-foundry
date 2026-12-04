#define _POSIX_C_SOURCE 200809L
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>

static int edit(int fd, size_t length, size_t index, char value) {
    struct stat st;
    if (fstat(fd, &st) == -1 || st.st_size < 0 ||
        length == 0 || index >= length ||
        (uintmax_t)length > (uintmax_t)st.st_size)
        return 0;
    char *bytes = mmap(NULL, length, PROT_READ | PROT_WRITE,
                       MAP_SHARED, fd, 0);
    if (bytes == MAP_FAILED) return 0;
    bytes[index] = value;
    int synced = msync(bytes, length, MS_SYNC) == 0;
    int unmapped = munmap(bytes, length) == 0;
    return synced && unmapped;
}

int main(void) {
    char path[] = "mapping-XXXXXX";
    const char initial[] = "ABCD";
    const size_t length = sizeof initial - 1;
    int fd = mkstemp(path);
    if (fd == -1) return 1;
    if (unlink(path) == -1) { close(fd); return 2; }
    int result = 3;
    if (ftruncate(fd, (off_t)length) == 0 &&
        pwrite(fd, initial, length, 0) == (ssize_t)length) {
        int zero = edit(fd, 0, 0, 'Z');
        int outside = edit(fd, length, length, 'Z');
        int oversize = edit(fd, length + 1, 0, 'Z');
        int ok = edit(fd, length, 1, 'X');
        char observed[4];
        if (!zero && !outside && !oversize && ok &&
            pread(fd, observed, length, 0) == (ssize_t)length) {
            printf("bytes=%.4s zero_rejected=%d end_rejected=%d oversize_rejected=%d sync_ok=%d\n",
                   observed, !zero, !outside, !oversize, ok);
            result = 0;
        }
    }
    if (close(fd) == -1) result = 4;
    return result;
}
