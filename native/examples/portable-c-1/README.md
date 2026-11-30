# Standard library versus operating-system APIs

Complete Linux example, ready to edit and run in the browser terminal.

## 33.1 Standard library versus operating-system APIs

Know which contract an API belongs to before calling it. Portable C is a language-and-library baseline, not a promise that every operating system offers the same services.

ISO C includes streams (fopen, fread, fputs, fflush), string processing, allocation, time interfaces, and the limited signal() facility. POSIX provides additional process and clock APIs; Win32 has different process, handle and synchronization services. /proc is a Linux host interface, not a file format or an ISO C facility. tmpfile creates a temporary binary update stream; it can fail on any host. Reposition before changing from writing to reading. Put required OS-specific capabilities behind an explicit interface, not inside the parser. Use the manual’s STANDARDS section to classify an interface, HISTORY to identify earlier versions, and SYNOPSIS to read the actual declaration. The Linux manual describes one implementation family; the inline C17 Wasm runtime and Browser Linux guest are distinct targets.

### Keep the portable rules behind an explicit host boundary

The same data contract can have different storage adapters.

A portable core defines encoding, validation, and data-operation rules. It calls an explicit host interface for storage and environment-dependent behavior. Separate adapters implement that interface for native files, browser storage, or a test fixture. Each adapter must document its actual failure and durability guarantees.

Adapters do not make every OS API portable; their contracts must be implemented and tested for each target.

### main.c

```c
#include <stdio.h>

int main(void) {
    FILE *file = tmpfile();
    if (!file) return 1;
    int ok = fputs("portable\n", file) >= 0 && fflush(file) == 0 && fseek(file, 0, SEEK_SET) == 0;
    char line[32];
    if (ok) ok = fgets(line, sizeof line, file) != NULL;
    if (fclose(file) != 0) ok = 0;
    if (!ok) return 1;
    printf("%s", line);
    return 0;
}
```

Output:

```text
portable
```

tmpfile opens the temporary stream; fputs writes text bytes; fflush and fseek prepare it for reading; fgets retrieves the line and fclose releases the stream on every successful-open path. The returned string contains a newline, so printing it does not require a second one.

**Which contract supplies the facility?**

| Contract | Example | Evidence |
| --- | --- | --- |
| ISO C17 | fputs / fgets / tmpfile | C library contract; check runtime return |
| POSIX | clock_gettime / fork | compile/link and runtime evidence |
| Win32 | native handles | host adapter contract |
| Linux-specific | /proc | explicit host capability |

**Watch for:** ISO C signal() exists, but POSIX signal masks, delivery rules, process groups, and signal-safe operations are additional contracts. Do not label all signal handling either universally available or universally Linux-only.

**Check:** Which dependency belongs outside a portable parser?

1. An explicit byte buffer and its length
2. Reading Linux /proc to discover process state

<details><summary>Answer</summary>

Reading Linux /proc to discover process state. The parser can operate on supplied bytes without depending on a particular host filesystem layout.

</details>

**Try:** Edit the example in Browser Linux.  Save your current draft before restoring or editing, and paste it back when finished. Open Browser Linux and select native/examples/portable-c-1/main.c in the source editor. Replace only the text portable in fputs with still portable and choose Run edited source in Linux. Expect still portable. Identify each ISO C call and the checks that prevent reading an unavailable line.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- [Read fopen(3)](../../manuals/fopen.3.txt) (included) — Read text/binary modes, creation behavior, and the failure result.
- [Read fread(3)](../../manuals/fread.3.txt) (included) — Check the difference between bytes and complete elements, and detect short reads.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

Native source: `native/examples/portable-c-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

