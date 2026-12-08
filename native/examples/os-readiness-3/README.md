# Signal dispositions and interruption policy

Complete Linux example, ready to edit and run in the browser terminal.

## 42.3 Signal dispositions and interruption policy

A signal is a notification; a handler is not a general-purpose callback.

POSIX sigaction installs a disposition, optionally returning the previous disposition, with an explicit mask and flags. In this single-threaded demonstration the handler only assigns a volatile sig_atomic_t variable. This supports the simple asynchronous flag access; it is not a general thread synchronization primitive. Avoid stdio, malloc and other operations not guaranteed async-signal-safe inside a handler. The program selects SIGUSR1, unblocks it while saving the earlier mask, raises the signal on itself, checks the flag, then restores the mask and prior disposition. SA_RESTART requests restarting certain interrupted operations; some calls still fail with EINTR and some operations restart by default or by platform rules. Do not infer that any particular system call was interrupted: no timing or scheduler dependency is needed here. The prior lesson separately checks retry and termination using a controlled script.

### main.c

```c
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
```

**Predict before running:** Predict the raw observed flag before and after raise. Then predict before (the Boolean check observed == 0 before raising), flag_set, and whether SA_RESTART was requested.

Output:

```text
before=1 flag_set=1 restart_requested=0
```

The signal is self-directed while unblocked. The raw observed flag starts at zero and is one after raise. The output before=1 is the Boolean check observed == 0 before raising, whereas flag_set=1 confirms the raw flag became one. The flag is checked outside the handler. There is no formatted output or dynamic allocation in the handler, and the old disposition and mask are restored. The output records the requested SA_RESTART policy, not the restart of a syscall.

**Notification and normal control flow**

| Stage | Owner | Action |
| --- | --- | --- |
| Install | Normal code | Save old disposition and mask |
| Raise | Normal code | Deliver self-directed signal |
| Handle | Signal handler | Set the flag |
| Observe and restore | Normal code | Check flag; restore state |

**Watch for:** Do not use signal delivery as a sleep substitute or use a handler to perform normal I/O work. Even with SA_RESTART, check return values and error codes according to each function contract.

**Check:** Which action should this simple signal handler take?

1. Assign the sig_atomic_t flag only
2. Print the signal message using printf
3. Assume an interrupted read resumed successfully

<details><summary>Answer</summary>

Assign the sig_atomic_t flag only. The flag is the handler’s only job. Normal code can inspect it and decide what to do next.

</details>

**Try:** Edit the example in Browser Linux.  Change action.sa_flags = 0 to action.sa_flags = SA_RESTART. Predict restart_requested=1, with the other values unchanged. In Browser Linux edit native/examples/os-readiness-3/main.c and run make example EXAMPLE=os-readiness-3 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: sigaction (included in the explanation above) — Course contract, not a bundled sigaction manual: set handler, signal mask and flags; check return and restore previous disposition. SA_RESTART applies to some calls only; a simple signal handler sets a volatile sig_atomic_t flag.

**Optional further reading (internet required):**

- [POSIX signal dispositions: sigaction](https://pubs.opengroup.org/onlinepubs/9799919799/functions/sigaction.html)

Native source: `native/examples/os-readiness-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-readiness-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.
