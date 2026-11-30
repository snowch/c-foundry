#include <stdio.h>
#ifdef USE_POSIX
#include <unistd.h>
#endif

int main(void) {
    int id = 42;
    int needed = snprintf(NULL, 0, "id=%d", id);
    if (needed < 0) return 1;
#ifdef USE_POSIX
    int written = dprintf(STDOUT_FILENO, "id=%d\n", id);
    if (written < 0 || written != needed + 1) return 1;
#endif
    printf("needed=%d\n", needed);
    return 0;
}
