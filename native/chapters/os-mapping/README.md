# Chapter 41: Mapped files, visibility and synchronization

Part 8: Concurrency in C. Teaching baseline: C17.

A file mapping associates a range of virtual addresses with bytes of a file. The operating system manages the backing pages; the program still owns its logical bounds and cleanup. Compare real shared and private mappings on a disposable file in Browser Linux or native POSIX. Neither a mapped store nor a successful sync in this example is proof of survival after power loss.

## Outcomes

- Distinguish virtual addresses, file offsets, logical length and page permissions.
- Check mapping and synchronization results, reject invalid bounds and release resources.
- Compare shared and private mappings using separate file reads and distinguish visibility from physical durability.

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

## 41.2 Private mappings and the durability boundary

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

- Course notes: msync(2) (included in the explanation above) — Offline contract: msync(addr, length, MS_SYNC) requests synchronized updates for a shared file mapping; zero means success and -1 reports an error. Use an aligned mapped address and a valid range. A failed sync does not roll back a store; success is not an observed power-loss test. Read-only or private mappings do not establish shared-file persistence. This is a course note, not a bundled msync manual.
- [Read mmap(2)](../../manuals/mmap.2.txt) (included) — Study the included mmap(2) page, including munmap: offset alignment, protections, MAP_SHARED and MAP_PRIVATE, MAP_FAILED, and release. A mapping does not extend the logical file length.
- [Read fsync(2)](../../manuals/fsync.2.txt) (included) — Compare an OS synchronization request with C stream flushing; read filesystem-specific limitations.

**Optional further reading (internet required):**

- [POSIX synchronization: msync(2)](https://pubs.opengroup.org/onlinepubs/9799919799/functions/msync.html)

**Use the documentation (optional):** Does a successful synchronization request establish crash durability?

<details><summary>Compare your answer</summary>

No. It reports the request outcome, not survival after a power loss.

</details>

Native source: `native/examples/os-mapping-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-mapping-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Defend a bounded file-mapping contract using independent bytes and failures.

1. Predict the shared file bytes and three rejected requests. In native/examples/os-mapping-1/main.c change the value in edit(fd, length, 1, 'X') to Y (or keep that edit if already done). Run make example EXAMPLE=os-mapping-1 RUN_ONLY=1 and compare AYCD with all flags unchanged.
2. Predict private and file bytes separately. In native/examples/os-mapping-2/main.c change view[1] from X to Y (or keep that edit if already done). Run make example EXAMPLE=os-mapping-2 RUN_ONLY=1 and compare private=AYCD file=ABCD. Explain why MAP_PRIVATE is not a durable update.
3. After both edits, run python3 tools/check_os_mapping.py --compiler gcc --learner-edited in Browser Linux. It compiles copies of your current files and checks both literal edited results without changing them. If an output differs, inspect and fix the edit, then rerun. The separate maintainer mutation audit (without --learner-edited) needs pristine starter files; do not run it on edited work or restore over your drafts.
4. Describe the distinction between visibility, a successful synchronization request and physical persistence after a crash.

### Check your work

- Only access live mapped bytes within the validated logical length, regardless of page rounding.
- The file read independently verifies observed shared bytes; do not equate this with a power-loss test.
- Private writes change the local view, not the backing file. Unmap and close each acquired resource.

Audit command (checks the documented portable target, not every extension):

```sh
python3 tools/check_os_mapping.py --compiler gcc --learner-edited
```

Chapter workspace command: `make chapter CHAPTER=os-mapping`.

Generated from dist/part8.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/os-mapping
