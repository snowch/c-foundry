#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

int main(void)
{
    errno = EBADF; /* Pretend a previous call left an error. */
    int written = dprintf(STDOUT_FILENO, "Hi!\n");
    if (written < 0) {
        perror("dprintf stdout");
        return 1;
    }
    printf("success=%d\n", written); /* Do not inspect errno on success. */

    errno = 0; /* Only isolate this demonstration; dprintf does not require it. */
    written = dprintf(-1, "Hi!\n");
    if (written >= 0) {
        fprintf(stderr, "Expected invalid descriptor to fail\n");
        return 1;
    }
    int saved_error = errno; /* Save before reporting or cleanup. */
    fprintf(stderr, "dprintf failed: %s\n", strerror(saved_error));
    if (saved_error != EBADF) {
        return 1;
    }
    puts("failure=EBADF");
    return 0;
}
