# Private mappings and the durability boundary

Complete Linux example, ready to edit and run in the browser terminal.

## 40.2 Private mappings and the durability boundary

A private mapping can change its local bytes without changing the backing file.

MAP_PRIVATE provides a private copy-on-write view for this fixture. The OS may initially share backing pages, then supply private storage when a process writes; this mechanism is not a promise about the number of physical copies. The four initialized bytes are mapped with read/write protection, index 1 is modified, and a copy is made before unmapping. The independent pread reads the file through its descriptor. With no other writer the file still contains ABCD. Compare this to lesson 1. MAP_SHARED allows updates to the backing object; a successful MS_SYNC result reports the requested synchronization, not a physical-device crash test. POSIX fsync requests synchronization of file data and relevant metadata; durable replacement and directory entries, filesystem semantics, hardware and failure assumptions require separate protocols. Neither this guest nor a native scratch-file run tests power loss.

### main.c

```c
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
```

**Predict before running:** Predict the private bytes and the file bytes; identify which one changes.

Output:

```text
private=AXCD file=ABCD
```

The private view changes from ABCD to AXCD. The local array records that view while it is still live. The following file read returns the original bytes after the view is released. Both arrays are printed with explicit four-byte precision.

**Watch for:** Do not assume private writes reach the file. Do not use a pointer after unmapping. Do not claim a durable transaction from a mapped store, a readback or a successful synchronization call.

**Check:** Which observation is evidence of crash durability?

1. A mapped write is visible through a pointer
2. A separate read returns the bytes before a crash
3. Neither alone; a durability protocol and its failure assumptions must be tested

<details><summary>Answer</summary>

Neither alone; a durability protocol and its failure assumptions must be tested. Visibility and synchronization status are not equivalent to survival after power loss.

</details>

**Try:** Edit the example in Browser Linux.  Change view[1] from X to Y. Predict private=AYCD file=ABCD. Run the edited example using make example EXAMPLE=os-mapping-2 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read strlen(3)](../../manuals/strlen.3.txt) (included) — strlen - calculate the length of a string
- Course notes: main (included in the explanation above) — Check the supported forms of main and what returning a status means.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: byte strings](https://en.cppreference.com/w/c/string/byte.html)
- [C reference: main](https://en.cppreference.com/w/c/language/main_function.html)

**Use the documentation (optional):** Does a successful file read establish crash durability?

<details><summary>Compare your answer</summary>

No. It verifies observed bytes, not survival after a power loss.

</details>

Native source: `native/examples/os-mapping-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-mapping-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

