# Mapping bounded file bytes

Complete Linux example, ready to edit and run in the browser terminal.

## 41.1 Mapping bounded file bytes

A file-backed mapping gives access to real file bytes within a checked range.

Revisit the [virtual-address model](https://snowch.github.io/c-foundry/#/architecture/virtual). POSIX mmap returns a pointer to a live mapped region or MAP_FAILED, not NULL on failure. The offset is zero here; other offsets must respect the platform page alignment. PROT_READ and PROT_WRITE request readable and writable pages. MAP_SHARED associates changes with the backing object. A page-rounded mapping does not give permission to read beyond the logical file length; a file truncated by another process may invalidate assumptions. This fixture owns one temporary file and does not allow another process to truncate it. The helper checks the actual size with fstat, rejects zero length and out-of-range indices before mapping, and checks MAP_FAILED before dereferencing. The file is initialized with four bytes; a short initial write or file read is a failure in this bounded fixture. For general transfers use the previous chapter’s partial-I/O loop.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>

static int edit(int fd, size_t length, size_t index, char value) {
    struct stat st;
    if (fstat(fd, &st) == -1 || st.st_size < 0 ||
        length == 0 || index >= length ||
        (uintmax_t)length > (uintmax_t)st.st_size)
        return 0;
    char *bytes = mmap(NULL, length, PROT_READ | PROT_WRITE,
                       MAP_SHARED, fd, 0);
    if (bytes == MAP_FAILED) return 0;
    bytes[index] = value;
    int synced = msync(bytes, length, MS_SYNC) == 0;
    int unmapped = munmap(bytes, length) == 0;
    return synced && unmapped;
}

int main(void) {
    char path[] = "mapping-XXXXXX";
    const char initial[] = "ABCD";
    const size_t length = sizeof initial - 1;
    int fd = mkstemp(path);
    if (fd == -1) return 1;
    if (unlink(path) == -1) { close(fd); return 2; }
    int result = 3;
    if (ftruncate(fd, (off_t)length) == 0 &&
        pwrite(fd, initial, length, 0) == (ssize_t)length) {
        int zero = edit(fd, 0, 0, 'Z');
        int outside = edit(fd, length, length, 'Z');
        int oversize = edit(fd, length + 1, 0, 'Z');
        int ok = edit(fd, length, 1, 'X');
        char observed[4];
        if (!zero && !outside && !oversize && ok &&
            pread(fd, observed, length, 0) == (ssize_t)length) {
            printf("bytes=%.4s zero_rejected=%d end_rejected=%d oversize_rejected=%d sync_ok=%d\n",
                   observed, !zero, !outside, !oversize, ok);
            result = 0;
        }
    }
    if (close(fd) == -1) result = 4;
    return result;
}
```

**Predict before running:** Predict the four file bytes and whether the three invalid requests are rejected before accessing a mapping.

Output:

```text
bytes=AXCD zero_rejected=1 end_rejected=1 oversize_rejected=1 sync_ok=1
```

mkstemp creates a unique disposable file in the current writable directory. Unlinking its name leaves the open descriptor usable until cleanup. ftruncate sets the length, pwrite initializes four bytes, then the checked edit changes index 1. msync with MS_SYNC requests synchronized updates and its return is checked; munmap releases the mapping even if synchronization reports failure. pread reads the backing file separately after unmapping. The code never uses the pointer after unmap.

**Mapping contract boundaries**

| Stage | Check | Meaning |
| --- | --- | --- |
| Before mapping | Length and index | Reject invalid logical range |
| Map | MAP_FAILED | No valid pointer on failure |
| Sync | MS_SYNC result | Report request outcome, not crash survival |
| Release | munmap then close | Stop using the mapping |

**Watch for:** Do not use MAP_FAILED as a pointer, touch bytes outside the logical length or access a mapping after munmap. Do not infer that a mapping keeps a file from being truncated by other actors. No deliberate protection or out-of-bounds fault is needed. A sync failure may leave data modified; it does not roll a store back.

**Check:** Why check the requested length against the file size even when address pages are larger?

1. The page rounding makes every byte a valid file byte
2. The logical backing length bounds our contract; page rounding does not extend it
3. The mmap call initializes new file bytes automatically

<details><summary>Answer</summary>

The logical backing length bounds our contract; page rounding does not extend it. A mapping deals in virtual pages, but the program must respect the logical backing range and its lifetime.

</details>

**Try:** Edit the example in Browser Linux.  Edit the value in edit(fd, length, 1, 'X') to Y. Predict AYCD with all flags unchanged. In Browser Linux edit native/examples/os-mapping-1/main.c and run make example EXAMPLE=os-mapping-1 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read mmap(2)](../../manuals/mmap.2.txt) (included) — Study the included mmap(2) page, including munmap: offset alignment, protections, MAP_SHARED and MAP_PRIVATE, MAP_FAILED, and release. A mapping does not extend the logical file length.
- Course notes: msync(2) (included in the explanation above) — Offline contract: msync(addr, length, MS_SYNC) requests synchronized updates for a shared file mapping; zero means success and -1 reports an error. Use an aligned mapped address and a valid range. A failed sync does not roll back a store; success is not an observed power-loss test. Read-only or private mappings do not establish shared-file persistence. This is a course note, not a bundled msync manual.

**Optional further reading (internet required):**

- [POSIX synchronization: msync(2)](https://pubs.opengroup.org/onlinepubs/9799919799/functions/msync.html)

Native source: `native/examples/os-mapping-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-mapping-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

