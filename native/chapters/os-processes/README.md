# Chapter 39: Processes, pipes, and child status

Part 8: Concurrency in C. Teaching baseline: C17.

A process is a running program with its own virtual address space and operating-system resources. Explore the POSIX user/kernel boundary using a bounded child, a pipe and a collected termination status. Unlike the earlier visual memory models, these examples run actual POSIX calls in Browser Linux or a supported native POSIX system. The inline ISO C runner cannot execute them. No scheduling order or physical hardware measurement is implied.

## Outcomes

- Distinguish a C executable from a running process and the kernel services it requests.
- Collect child data through a pipe without treating ordinary process variables as shared state.
- Observe replacement of a child program and collect its termination status, including failure.

## 39.1 Separate process state and pipe bytes

fork creates a child process; ordinary automatic objects are not a shared communication channel.

Read [fork(2)](https://snowch.github.io/c-foundry/#/manual/fork.2) and [pipe(2)](https://snowch.github.io/c-foundry/#/manual/pipe.2) in the bundled manuals. On a supported POSIX system, pipe requests two file descriptors from the operating system and fork creates a child. The child receives copies of the process state and descriptor references. Each process has its own virtual address space; changing an ordinary local variable in the child does not change the parent variable. A kernel-managed pipe carries bytes between the two processes. The child closes its unused read descriptor and the parent closes its unused write descriptor; EOF is possible after all write descriptors close. The bounded reader accepts short reads, retries EINTR and checks the total before using the data. waitpid collects the specific child; only after WIFEXITED succeeds may WEXITSTATUS be used. The output order follows the parent program, not an inferred scheduler order.

### main.c

```c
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
```

**Predict before running:** Predict the parent value, four bytes and exit status independently.

Output:

```text
parent=3 bytes=4 message=C17! child_status=7
```

The child sets its copy of private_value to 8, transfers four initialized bytes and closes the write descriptor. The parent receives the four bytes and observes EOF, closes the read descriptor, then waits for that child and prints its own unchanged variable and the collected status. The checked exit status is separate from the pipe bytes.

**Three independent observations**

| Observation | Source | Expected |
| --- | --- | --- |
| Parent value | Parent local object | 3 |
| Message | Pipe bytes | C17! |
| Status | waitpid and WEXITSTATUS | 7 |

**Watch for:** Do not expect ordinary heap or stack writes in a child to appear in its parent. Do not keep an unused pipe write descriptor open while waiting for EOF. A read does not have to deliver the entire message. Native POSIX APIs are not ISO C or guaranteed on every C host.

**Check:** What communicates the four bytes to the parent?

1. The child assignment to private_value
2. The kernel-managed pipe
3. A promised child-first schedule

<details><summary>Answer</summary>

The kernel-managed pipe. The processes have separate ordinary objects; file descriptors reference a pipe that carries the bytes.

</details>

**Try:** Edit the example in Browser Linux.  Change "C17!" to "C23?" and the success status from 7 to 9. Predict parent=3 bytes=4 message=C23? child_status=9. In Browser Linux edit native/examples/os-processes-1/main.c, then run make example EXAMPLE=os-processes-1 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: main (included in the explanation above) — Check the supported forms of main and what returning a status means.
- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: main](https://en.cppreference.com/w/c/language/main_function.html)
- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

Native source: `native/examples/os-processes-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-processes-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 39.2 Replacing a child program and collecting status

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

## Build it yourself

Explain and check a bounded process lifecycle without assuming a schedule.

1. Predict the parent variable, four pipe bytes and child status before running the first example.
2. Edit the child payload and status, run only the edited example and compare with a separately written expected line.
3. Run the self-exec example, then use the independent checker to verify controlled failure and successful child collection.

### Check your work

- The parent variable stays 3 even after the child assigns 8.
- The four message bytes and exit status are checked separately.
- An exec failure cannot count as a successful replacement; the child exits and the parent reaps it.

Audit command (checks the documented portable target, not every extension):

```sh
python3 tools/check_os_processes.py --compiler gcc
```

Chapter workspace command: `make chapter CHAPTER=os-processes`.

Generated from dist/part8.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/os-processes
