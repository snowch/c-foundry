#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

int main(int argc, char **argv) {
    if (argc == 2 && strcmp(argv[1], "child-demo") == 0)
        return 9;
    if (argc != 1) return 2;
    pid_t child = fork();
    if (child == -1) return 3;
    if (child == 0) {
        execl(argv[0], argv[0], "child-demo", (char *)0);
        _exit(127);
    }
    int status;
    pid_t waited;
    do { waited = waitpid(child, &status, 0); } while (waited == -1 && errno == EINTR);
    if (waited != child || !WIFEXITED(status)) return 4;
    int result = WEXITSTATUS(status);
    printf("child_status=%d exec_demo_ok=%d\n", result, result == 9);
    return result == 9 ? 0 : 5;
}
