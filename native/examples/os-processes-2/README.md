# Replacing a child program and collecting status

Complete Linux example, ready to edit and run in the browser terminal.

## 38.2 Replacing a child program and collecting status

exec replaces the calling process image on success; waitpid observes termination, not successful replacement by itself.

The child calls execl with the exact executable path supplied by the local test invocation and one fixed argument. That argument selects the bounded child-demo branch of the same program, so no shell command or external target is involved. A successful exec never returns to the old child code. If exec returns, the child uses _exit(127); it does not accidentally continue the parent path or flush inherited stdio buffers. The parent retries an interrupted wait, checks normal termination and compares the resulting code to the expected child-demo result. A collected status alone does not prove that arbitrary programs ran successfully: 127 is a convention for this particular failure path, not a universal proof about an unknown program. Run the compiled executable by its path, as the documented example command does.

### main.c

```c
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
```

**Predict before running:** Which status will the parent print, and does the old child continue after successful exec?

Output:

```text
child_status=9 exec_demo_ok=1
```

fork creates a child which replaces its image with the same bounded executable and argument. The new program returns 9. The parent verifies the child exited normally, extracts 9 and returns success only for that expected code. The failure adapter in the checker uses the directory / as the exec pathname, which cannot be executed as a regular program; the parent reports 127 and returns failure.

**Watch for:** Do not pass arbitrary strings through a shell or treat a successful fork as a successful exec. The success branch of execl does not return. A failed wait or signal termination must not be decoded as a normal exit.

**Check:** Why is _exit(127) immediately after execl in the child?

1. The line runs only when the exec call returns with failure
2. It runs after the new image exits
3. It restarts the parent

<details><summary>Answer</summary>

The line runs only when the exec call returns with failure. On success exec replaces the process image and does not return. A returning exec indicates failure, so the child terminates explicitly.

</details>

**Try:** Edit the example in Browser Linux.  Change the child-demo return from 9 to 6 and both result == 9 comparisons to result == 6. Predict child_status=6 exec_demo_ok=1, then run only the edited example in Browser Linux.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: main (included in the explanation above) — Check the supported forms of main and what returning a status means.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: main](https://en.cppreference.com/w/c/language/main_function.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

**Use the documentation (optional):** Does a collected child status prove all exec calls succeeded?

<details><summary>Compare your answer</summary>

No. Check the expected status and explicit failure path; the POSIX wait contract is separate from ISO C main.

</details>

Native source: `native/examples/os-processes-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-processes-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

