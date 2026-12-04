#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <stdlib.h>
#include <sys/mman.h>
#include <unistd.h>

int main(void) {
    char path[] = "private-XXXXXX";
    const char initial[] = "ABCD";
    const size_t length = sizeof initial - 1;
    int fd = mkstemp(path);
    if (fd == -1) return 1;
    if (unlink(path) == -1) { close(fd); return 2; }
    int result = 3;
    if (ftruncate(fd, (off_t)length) == 0 &&
        pwrite(fd, initial, length, 0) == (ssize_t)length) {
        char *view = mmap(NULL, length, PROT_READ | PROT_WRITE,
                          MAP_PRIVATE, fd, 0);
        if (view != MAP_FAILED) {
            view[1] = 'X';
            char local[4], file[4];
            for (size_t i = 0; i < length; ++i) local[i] = view[i];
            int unmapped = munmap(view, length) == 0;
            if (unmapped &&
                pread(fd, file, length, 0) == (ssize_t)length) {
                printf("private=%.4s file=%.4s\n", local, file);
                result = 0;
            }
        }
    }
    if (close(fd) == -1) result = 4;
    return result;
}
