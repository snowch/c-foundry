# Poll and buffered EOF

Complete Linux example, ready to edit and run in the browser terminal.

## 42.1 Poll and buffered EOF

Readiness indicates possible progress on a descriptor, not a whole message.

After [descriptor byte streams](https://snowch.github.io/c-foundry/#/chapter/os-fd-io/1) and [mapped file visibility](https://snowch.github.io/c-foundry/#/chapter/os-mapping/2), return to pipe bytes that arrive asynchronously. POSIX poll takes an array of pollfd records, the count of records, and a timeout in milliseconds; zero asks for an immediate observation, positive values bound the requested wait, and -1 waits indefinitely. A positive return counts descriptors with reported events, zero means timeout, and -1 means error (possibly EINTR). POLLIN means input can be read without blocking in the observed state; POLLHUP reports hangup, not proof that every buffered byte has been consumed. Read the revents bits individually because event combinations vary. In this single-threaded fixture the only writer is ours. Four known bytes fit in the newly created empty pipe; we deliberately reject any unexpected short transfer. Unlike the general partial-I/O loop in the File descriptors and partial I/O chapter, this is a tightly controlled readiness fixture.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <poll.h>
#include <stdio.h>
#include <unistd.h>

int main(void) {
    int p[2];
    if (pipe(p) == -1) return 1;
    int rc = 2;
    int writer = p[1];
    struct pollfd watch = { .fd = p[0], .events = POLLIN };
    /* Neither endpoint has another user in this fixture. */
    int empty = poll(&watch, 1, 0) == 0;
    const char bytes[] = "C17!";
    char got[4], tail;
    if (!empty || write(writer, bytes, 4) != 4 ||
        poll(&watch, 1, 0) != 1 || !(watch.revents & POLLIN))
        goto done;
    int ready = 1;
    int closed = close(writer);
    writer = -1;
    if (closed == -1) goto done;
    /* A hangup may coexist with unread bytes. Read before reporting EOF. */
    if (poll(&watch, 1, 0) != 1 ||
        !(watch.revents & POLLIN) ||
        (watch.revents & (POLLERR | POLLNVAL)) ||
        read(p[0], got, sizeof got) != 4)
        goto done;
    if (poll(&watch, 1, 0) != 1 ||
        !(watch.revents & POLLHUP) || read(p[0], &tail, 1) != 0)
        goto done;
    printf("empty_timeout=%d ready=%d drained=%.4s eof=1\n",
           empty, ready, got);
    rc = 0;
done:
    if (writer != -1 && close(writer) == -1) rc = 3;
    if (close(p[0]) == -1) rc = 3;
    return rc;
}
```

**Predict before running:** Predict the first poll result, the drained bytes, and when EOF becomes observable.

Output:

```text
empty_timeout=1 ready=1 drained=C17! eof=1
```

The first poll observes a live empty pipe without waiting. The write makes bytes available. Close the only writer, then poll and drain the buffered bytes before the final read returns zero. The code checks required bits rather than whole event masks. Both acquired descriptors are closed exactly once.

**Pipe readiness and consumption**

| Pipe state | Observation | Next action |
| --- | --- | --- |
| Live, empty | poll returns 0 | Wait later or report timeout |
| Bytes queued | POLLIN | Read actual bytes |
| Writer closed, bytes queued | Readable; HUP may coexist | Drain bytes |
| Writer closed, drained | POLLHUP; read returns zero | EOF |

**Watch for:** Do not replace a read with a poll result or interpret POLLHUP as permission to discard queued bytes. In concurrent code readiness may change before the next operation; use nonblocking I/O and handle would-block.

**Check:** The writer closes with four unread bytes queued. What should the reader do?

1. Report EOF immediately and drop all queued bytes
2. Read the available bytes, then observe EOF through read returning zero
3. Expect poll to return the four-byte message itself

<details><summary>Answer</summary>

Read the available bytes, then observe EOF through read returning zero. Hangup and unread data can coexist. Consume the queued bytes before a zero-byte result establishes end of stream.

</details>

**Try:** Edit the example in Browser Linux.  Change "C17!" to "C23?" and predict drained=C23? with all flags unchanged. In Browser Linux edit native/examples/os-readiness-1/main.c and run make example EXAMPLE=os-readiness-1 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: poll (included in the explanation above) — Course contract, not a bundled poll manual: poll reports descriptors with events, zero on timeout or -1 with errno. Inspect revents bits; drain readable bytes before treating read returning zero as EOF. A positive timeout is a requested wait in milliseconds, not a real-time promise.

**Optional further reading (internet required):**

- [POSIX readiness: poll](https://pubs.opengroup.org/onlinepubs/9799919799/functions/poll.html)

Native source: `native/examples/os-readiness-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-readiness-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.
