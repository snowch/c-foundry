#define _POSIX_C_SOURCE 200809L
#include <signal.h>
#include <stdio.h>

static volatile sig_atomic_t observed;
static void note(int signo) {
    (void)signo;
    observed = 1;
}

int main(void) {
    struct sigaction action = { .sa_flags = 0 }, previous;
    sigset_t one, old_mask;
    const int chosen = SIGUSR1;
    if (sigemptyset(&action.sa_mask) == -1 ||
        sigemptyset(&one) == -1 || sigaddset(&one, chosen) == -1)
        return 1;
    action.sa_handler = note;
    action.sa_flags = 0; /* No SA_RESTART request. */
    if (sigaction(chosen, &action, &previous) == -1) return 2;
    int rc = 3;
    if (sigprocmask(SIG_UNBLOCK, &one, &old_mask) == 0) {
        observed = 0;
        int before = observed == 0;
        if (raise(chosen) == 0 && observed == 1) {
            printf("before=%d flag_set=1 restart_requested=%d\n",
                   before, !!(action.sa_flags & SA_RESTART));
            rc = 0;
        }
        if (sigprocmask(SIG_SETMASK, &old_mask, NULL) == -1) rc = 4;
    }
    if (sigaction(chosen, &previous, NULL) == -1) rc = 4;
    return rc;
}
