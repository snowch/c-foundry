# Chapter 10: Files, bytes, and reliable C

Part 2: Understand memory and practical C. Teaching baseline: C17.

Read and write C streams, work with bits, and encode records as specified bytes. Build on arrays, unsigned values, ownership, structs and multiple source files. Browser Linux runs the file project and the optional GDB investigation. Export a work archive to keep files from the guest.

## Outcomes

- Manage FILE resources and distinguish buffering from durability.
- Use unsigned masks and explicit endian encoding.
- Validate a binary record format with fixtures, malformed input, and native diagnostics.

## 10.1 Text and binary file I/O

A C stream is an interface for reading or writing a sequence of data. A buffer holds bytes temporarily. A FILE * identifies an open stream and lets the program use its buffer and position. This example uses a temporary stream in the Browser Linux POSIX environment; no existing learner file is opened for writing.

`tmpfile` opens a temporary binary stream for writing and reading. Check the pointer before using it. `fputs` writes a string and returns EOF on failure. `fflush` sends buffered output to the host environment and `fseek` moves the position to the start here; each reports failure through its own return value. `fgets` returns NULL on either EOF or an error; use `ferror` to distinguish an error. Read the POSIX contract for errno; the ISO C return/stream indicators are not a general guarantee that errno was set. This prepared guest has also been observed returning EOF on fputs to a read-only stream without setting errno, while the host supplied EBADF. The example clears errno immediately before fputs so this observed failure can be reported even when the guest leaves the number at zero. The other calls use their documented POSIX failure contracts to get the error number. Check the documented failure indicator first, then save errno before cleanup. A nonzero errno value alone does not establish that the current call failed. The open-failure branch calls [perror(3)](https://snowch.github.io/c-foundry/#/manual/perror.3) immediately; it prints the operation and the current error description to stderr. For a failed operation on an open stream, close_failed receives the saved error number by value, closes once, and uses [strerror(3)](https://snowch.github.io/c-foundry/#/manual/strerror.3) for the saved error number. A zero saved after the observed fputs failure gets a message that names the operation and reports the missing number. fclose can fail too; even then the stream is no longer usable. The separate cleanup message cannot replace the original diagnostic. See [errno(3)](https://snowch.github.io/c-foundry/#/manual/errno.3) and [fclose(3)](https://snowch.github.io/c-foundry/#/manual/fclose.3).

### main.c

```c
#include <errno.h>
#include <stdio.h>
#include <string.h>

static int close_failed(FILE *file, const char *operation, int saved) {
    // The caller saved the primary error before cleanup.
    if (fclose(file) == EOF) perror("cleanup fclose");
    if (saved != 0)
        fprintf(stderr, "%s: %s\n", operation, strerror(saved));
    else
        fprintf(stderr, "%s failed (no error number supplied)\n", operation);
    return 1;
}

int main(void) {
    FILE *file = tmpfile();
    if (!file) { perror("open stream"); return 1; }
    errno = 0; // Distinguish an absent fputs error number from a stale one.
    if (fputs("Ada\n", file) == EOF)
        return close_failed(file, "fputs", errno);
    if (fflush(file) == EOF)
        return close_failed(file, "fflush", errno);
    if (fseek(file, 0, SEEK_SET) != 0)
        return close_failed(file, "fseek", errno);
    char line[16];
    if (!fgets(line, sizeof line, file)) {
        int saved = errno;
        if (ferror(file)) return close_failed(file, "fgets", saved);
        fputs("unexpected EOF\n", stderr);
        if (fclose(file) == EOF) perror("fclose");
        return 1;
    }
    if (printf("%s", line) < 0)
        return close_failed(file, "printf", errno);
    if (fclose(file) == EOF) { perror("fclose"); return 1; }
    return 0;
}
```

**Predict before running:** For the original and the negative-seek edit, predict stdout, the operation named on stderr (if any) and whether the process exits successfully.

Output:

```text
Ada
```

On success the checks write Ada, flush the buffer, seek to the start, read the line, check the printf result and close the stream. On a documented write, flush or seek failure, the third argument copies errno before close_failed executes. If fgets returns NULL, capture errno before inspecting the stream; use that saved number only if ferror is set. Unexpected EOF is a separate failure of this program’s expectation, not evidence of an errno error. If opening fails there is no stream to close. Every other exit closes exactly once. The caller can use the nonzero exit status to decide whether to report, recover or propagate failure.

### The stream position moves before the read

Why does fseek(file,0,SEEK_SET) come before fgets?

Why does fseek(file,0,SEEK_SET) come before fgets? Write Ada\n. The update stream position advances past the written text.; fflush; fseek to position 0. Check both operations; reposition before changing from writing to reading.; fgets reads Ada\n. The read starts at the beginning.; fclose. Check close as well as earlier I/O.. This is the supplied temporary update stream. It does not assert that text-stream positions are portable byte counts or that every platform stores a newline as one byte.

This is the supplied temporary update stream. It does not assert that text-stream positions are portable byte counts or that every platform stores a newline as one byte. Illustration of the supplied example; edits do not update this picture.

**Watch for:** Do not inspect errno on success or treat clean EOF as an errno failure. Do not close or use a stream again after fclose, even if the close reports failure. Do not blindly retry a failed write: some data may already have been written. Buffering and persistence are different stages; successful fflush is not a crash-durability guarantee. For a specified byte format, open named files in binary mode using rb or wb.

**Check:** Suppose fseek returns failure and sets errno to EINVAL (invalid argument) in the POSIX environment, and subsequent fclose changes errno. Which value should the primary diagnostic describe?

1. The errno value after fclose
2. The saved EINVAL value from the failed fseek
3. No error if fclose succeeds

<details><summary>Answer</summary>

The saved EINVAL value from the failed fseek. The failed fseek is the primary operation. Copy its documented error number before cleanup, report that saved value and report cleanup failure separately if it occurs.

</details>

**Try:** Edit the example in Browser Linux.  In the Browser Linux source editor, select native/examples/files-bytes-1/main.c. Run the original and predict Ada and exit status 0. Restore the original if needed. Change only fseek(file, 0, SEEK_SET) to fseek(file, -1, SEEK_SET). Seeking before the start of this temporary file fails with EINVAL on the POSIX target. Predict the operation named on stderr and exit status, then choose Run edited source in Linux. The error description text may vary. Explain why no later fgets runs and why fclose is called once. No existing learner file is modified.

**Extend the example:** Restore the original. After the complete if (printf(...)) check (including its return statement), insert int no_more = fgets(line, sizeof line, file) == NULL; and printf("no_more=%d eof=%d error=%d\n", no_more, feof(file) != 0, ferror(file) != 0);. Predict the three fields and run. Compare clean EOF with the negative-seek failure. For another Linux experiment, restore the original and change FILE *file = tmpfile(); to FILE *file = fopen("/dev/null", "r");. The write fails, but the prepared guest may not supply errno. Compare the reported diagnostic with the host if available; in both cases the return value signals failure. For TinyDB, a failed read must not be mistaken for a valid empty record or a successful save; leave existing data unchanged and propagate failure to the caller that decides recovery.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read fread(3)](../../manuals/fread.3.txt) (included) — Check the difference between bytes and complete elements, and detect short reads.
- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- [Read fgets(3)](../../manuals/fgets.3.txt) (included) — Check the buffer-size argument, newline retention, terminator, and failure result.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)

**Use the documentation (optional):** How can fread return fewer complete elements than requested, and how do you distinguish EOF from an I/O error?

<details><summary>Compare your answer</summary>

Both EOF and an I/O error can cause a short read. Inspect the stream’s feof and ferror indicators; do not treat every short read as ordinary EOF.

</details>

Native source: `native/examples/files-bytes-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 10.2 Fixed-width integers, bitwise operations, and masks

Use an unsigned integer to store several on/off flags. A mask selects the bits to change or test. Bit zero is the least significant bit.

Also editable and runnable inline in the browser course. Run here, or use Browser Linux for a full GCC build.

`UINT32_C(1) << 2` forms a mask with bit 2 set. flags |= mask sets that bit and flags & mask tests it. flags &= ~mask clears selected bits because ~ inverts the mask. flags ^= mask toggles selected bits. These edits use a 32-bit mask on the course targets. A shift count must be within the width of the promoted left operand. PRIx32 supplies the format for printing a uint32_t in hexadecimal.

### main.c

```c
#include <stdio.h>
#include <stdint.h>
#include <inttypes.h>

int main(void) {
    uint32_t flags = 0;
    flags |= UINT32_C(1) << 2;
    flags |= UINT32_C(1) << 5;
    flags &= ~(UINT32_C(1) << 2);
    printf("hex=%" PRIx32 " bit2=%d bit5=%d\n", flags,
           (flags & (UINT32_C(1) << 2)) != 0,
           (flags & (UINT32_C(1) << 5)) != 0);
    return 0;
}
```

**Predict before running:** What happens to each output field if you remove the clear operation?

Output:

```text
hex=20 bit2=0 bit5=1
```

flags begins at zero. Setting bits 2 and 5 gives 0x24, or decimal 36. Clearing bit 2 leaves 0x20, or decimal 32. The final comparisons print bit2=0 and bit5=1.

### Clearing one flag preserves the other

Which bit changes when the code clears bit 2?

Bits are numbered from zero at the least significant end. After setting bits 2 and 5, the low eight bits are 00100100, hexadecimal 24, decimal 36. Clearing bit 2 gives 00100000, hexadecimal 20, decimal 32. Bit 5 remains set. The upper 24 bits of the uint32_t value stay zero.

Bit 5 stays set; only bit 2 is cleared. The upper 24 bits stay zero. These are bit positions, not memory byte order; hex=20 means decimal 32.

**Watch for:** Shifting by a negative count or by a count at least as large as the promoted operand’s width is undefined. Bitwise & also does not short-circuit like logical &&.

**Check:** Which operation clears the selected bit while preserving the others?

1. flags &= ~mask
2. flags = ~mask

<details><summary>Answer</summary>

flags &= ~mask. The inverted mask puts a zero at each selected bit. AND clears those bits and preserves each bit where the inverted mask has a one.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/files-bytes/2). Remove only flags &= ~(UINT32_C(1) << 2);. Predict hex=, bit2= and bit5=, then choose Run code. Explain which mask operation would change the differing bit.

**Extend the example:** Restore the starter. Immediately before printf, add flags ^= UINT32_C(1) << 5;. Predict the three fields, run, and explain what toggling does to a flag that is already set.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/files-bytes-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 10.3 Endianness and explicit serialization

Serialization converts values into a specified sequence of bytes. Define each field’s width and byte order so another program can reconstruct the values.

Also editable and runnable inline in the browser course. Run here, or use Browser Linux for a full GCC build.

This program requires eight-bit bytes and uint32_t. Shifting by 0, 8, 16 and 24 bits brings each group of eight into the low positions. Converting to unsigned char keeps those low eight bits. The encoder stores the least significant byte first, giving little-endian order. The decoder shifts each byte back into place as uint32_t and combines the pieces with OR. With data from outside the program, first check that four input bytes are available.

### main.c

```c
#include <stdio.h>
#include <stdint.h>
#include <limits.h>

int main(void) {
    if (CHAR_BIT != 8) return 1;
    uint32_t value = UINT32_C(0x12345678);
    unsigned char bytes[4];
    for (unsigned i = 0; i < 4; i++) bytes[i] = (unsigned char)(value >> (8 * i));
    uint32_t decoded = (uint32_t)bytes[0] | ((uint32_t)bytes[1] << 8) |
                       ((uint32_t)bytes[2] << 16) | ((uint32_t)bytes[3] << 24);
    printf("%02x %02x %02x %02x\nround trip=%d\n",
           (unsigned)bytes[0], (unsigned)bytes[1],
           (unsigned)bytes[2], (unsigned)bytes[3], decoded == value);
    return 0;
}
```

**Predict before running:** Which byte will be stored at index 0 after changing the number to 0x00000102?

Output:

```text
78 56 34 12
round trip=1
```

The number 0x12345678 has byte groups 12, 34, 56 and 78 from highest to lowest significance. The array stores 78, 56, 34 and 12 at offsets 0 through 3. These byte positions follow the encoding on any supported host byte order. The decoder reconstructs the original value.

### Four ordered bytes encode one number

Array indexes increase as the significance of these bytes decreases.

The starter stores 0x12345678 in little-endian order. Index 0 contains 78 in hexadecimal. Index 1 contains 56, index 2 contains 34 and index 3 contains 12. The encoder selects those bytes by shifting right by 0, 8, 16 and 24 bits in turn.

Each cell shows one hexadecimal byte of the starter’s encoded array.

**Watch for:** Writing a raw struct bakes in padding and representation assumptions. Casting the input buffer to an integer pointer can also violate alignment or aliasing rules.

**Check:** What determines the byte order in this encoded array?

1. The explicit extraction and reconstruction rules
2. The host’s native layout

<details><summary>Answer</summary>

The explicit extraction and reconstruction rules. The representation is specified by the algorithm rather than a raw memory dump.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/files-bytes/3). Change 0x12345678 to 0x00000102. Predict the four hexadecimal bytes and round trip=. Choose Run code and explain how the shift and conversion determine the first byte.

**Extend the example:** Set value to UINT32_C(0x00001234). Initialize the array as unsigned char bytes[4] = {0x34, 0x12, 0, 0}; and remove the encoding loop. Change the output label round trip to fixture. Run the decoder on these known bytes and check fixture=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/files-bytes-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 10.4 Undefined behavior, assertions, and debugging

Undefined behavior means the C standard places no requirements on what happens for an invalid operation. Validate an index before an array access.

Also editable and runnable inline in the browser course. This program runs in the inline C17 toolchain. Use the optional GDB lesson for step-by-step inspection in Browser Linux.

The helper at assumes values points to a live array of at least count elements and index is below count. The assertions document part of that contract. Defining NDEBUG can disable assertions, so main also checks index before calling at. That check represents the boundary where a program rejects an invalid input.

### main.c

```c
#include <stdio.h>
#include <assert.h>

int at(const int *values, size_t count, size_t index) {
    assert(values != NULL);
    assert(index < count);
    return values[index];
}

int main(void) {
    const int values[] = {4, 8, 12};
    size_t index = 2;
    if (index >= 3) return 1;
    printf("%d\n", at(values, 3, index));
    return 0;
}
```

**Predict before running:** Which part of the program decides whether index 3 reaches the helper?

Output:

```text
12
```

The starter sets index to 2. The guard accepts it, so the program reads values[2] and prints 12. With index 3, main returns 1 before at receives the call.

**Watch for:** A dangling pointer is not safe because its address is non-null. Likewise, changing optimization settings may expose a bug, but does not make undefined behavior valid at another setting.

**Check:** Should an assertion be the only validation of untrusted input?

1. Yes
2. No

<details><summary>Answer</summary>

No. Assertions can disappear; external input still needs a runtime error-handling policy.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/files-bytes/4). Change size_t index = 2; to size_t index = 1;. Predict the value and choose Run code. Next set index to 3 and predict which guard runs. Inspect the run status and diagnostics, then restore index 2. Explain why the invalid index never reaches the array access.

**Extend the example:** With index set to 3, replace the guard with if (index >= 3) { puts("index rejected"); return 0; }. Run again. The explicit message shows the branch taken, while the successful exit lets Console display it.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- [Read assert(3)](../../manuals/assert.3.txt) (included) — Check what the diagnostic macro does and how NDEBUG changes its behavior.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

Native source: `native/examples/files-bytes-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 10.5 Testing, sanitizers, portability, and browser runtime limits

Combine tests with compiler diagnostics, sanitizers, and portability checks. Each tool detects a different set of mistakes; none is a proof that a program is correct.

Also editable and runnable inline in the browser course. The inline runner uses C17. Sanitizers are optional native tools with their own setup. The source also runs with GCC in Browser Linux.

copy_checked receives valid separate source and destination storage. The source must be terminated, and the destination must have the stated capacity. The helper rejects a source whose length reaches capacity because copying needs one extra byte for the terminator. Compiler diagnostics report selected issues when building. AddressSanitizer and UndefinedBehaviorSanitizer check selected operations while a supported build runs. Optional external 64-bit Linux diagnostic and repair experiment: choose [Read the standalone guide](https://snowch.github.io/c-foundry/assets/qualified-execution-guide.txt) (no guest; readable after saving the offline course). While online, open [Browser Linux](https://snowch.github.io/c-foundry/#/linux) only to choose Download course source bundle (optional); do not start the guest. On the external computer, extract with `tar -xzf c-foundry-browser.tar.gz` and read `c-foundry/docs/qualified-execution.md`. To edit here first, use Edit a course file in this browser and Download edited file, not Run edited source in Linux; browser Back returns to this lesson. The guide supplies editable C files and actual ASan/LeakSanitizer and UBSan reports followed by checked repairs. Current i586 and inline browser runners are not qualified for these sanitizer commands; export the saved source to external Linux. The ordinary copy exercise remains available here.

### main.c

```c
#include <stdio.h>
#include <string.h>
#include <stdbool.h>

bool copy_checked(char *destination, size_t capacity, const char *source) {
    size_t length = strlen(source);
    if (length >= capacity) return false;
    memcpy(destination, source, length + 1);
    return true;
}

int main(void) {
    char small[4];
    printf("short=%s\n", copy_checked(small, sizeof small, "Ada") ? "ok" : "rejected");
    printf("too-long=%s\n", copy_checked(small, sizeof small, "Grace") ? "ok" : "rejected");
    return 0;
}
```

**Predict before running:** What is the smallest capacity that lets both calls succeed?

Output:

```text
short=ok
too-long=rejected
```

Ada needs four bytes including the terminator and fits in small[4]. Grace needs six bytes. The second call returns false before it copies. The printed fields show return values. Test the stored string after rejection to check that it still contains the earlier value.

**Watch for:** Sanitizers have coverage and platform limits. They do not generally prove ownership, absence of logical errors, or race freedom; concurrency needs additional tools and reasoning.

**Check:** Does a sanitizer-clean run prove there are no bugs?

1. Yes
2. No

<details><summary>Answer</summary>

No. A clean run reports the absence of a detected problem on the executed paths. Test additional paths and compare their results with the contract.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/files-bytes/5). Change small[4] to small[6]. Predict both status fields and choose Run code. Repeat with small[5]. Explain how the terminator determines which capacity is sufficient, then restore small[4].

**Extend the example:** With small[4], change the first printf to bool short_ok = copy_checked(small, sizeof small, "Ada"); followed by printf("short=%s\n", short_ok ? "ok" : "rejected");. Add if (short_ok) printf("stored=%s\n", small); after the second printf. Predict whether the rejected copy changed the destination and check Console.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: instrumentation (included in the explanation above) — Read what each sanitizer observes and which runtime/toolchain it needs.
- Course notes: warning options (included in the explanation above) — Look up a diagnostic option and the conditions it reports.
- Course notes: WebAssembly concepts (included in the explanation above) — Distinguish source code, a Wasm module, and the host/runtime that supplies its environment.

**Optional further reading (internet required):**

- [GCC manual: instrumentation](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html)
- [GCC manual: warning options](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)
- [WebAssembly concepts](https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts)

Native source: `native/examples/files-bytes-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 10.6 A portable binary record format

A portable record format starts with a written specification and a decoder that rejects malformed input. An exact-size record is a useful first step before the database introduces pages and variable-length values.

Also editable and runnable inline in the browser course. This example uses an array of ten bytes. The native project also checks a temporary file. Use a work archive to preserve files you create in Browser Linux.

The record has ten bytes. Offsets 0 and 1 store ASCII C and F. Offset 2 stores version 1. Offset 3 is reserved and must be zero. Offsets 4 through 7 store a little-endian uint32_t ID. Offsets 8 and 9 store a little-endian uint16_t score. Use eight-bit bytes and live input and output objects. encode requires ten writable bytes. decode checks the length and header before reading the payload and assigns the output record only after those checks.

### main.c

```c
#include <stdio.h>
#include <stdint.h>
#include <inttypes.h>
#include <stdbool.h>
#include <limits.h>

typedef struct { uint32_t id; uint16_t score; } Record;

void encode(unsigned char out[10], Record row) {
    out[0] = 0x43; out[1] = 0x46; out[2] = 1; out[3] = 0;
    for (unsigned i = 0; i < 4; i++) out[4 + i] = (unsigned char)(row.id >> (i * 8));
    out[8] = (unsigned char)row.score;
    out[9] = (unsigned char)(row.score >> 8);
}

bool decode(const unsigned char *bytes, size_t length, Record *out) {
    if (length != 10 || bytes[0] != 0x43 || bytes[1] != 0x46 ||
        bytes[2] != 1 || bytes[3] != 0) return false;
    Record row = {0, 0};
    for (unsigned i = 0; i < 4; i++) row.id |= (uint32_t)bytes[4 + i] << (i * 8);
    row.score = (uint16_t)((uint16_t)bytes[8] | ((uint16_t)bytes[9] << 8));
    *out = row;
    return true;
}

int main(void) {
    if (CHAR_BIT != 8) return 1;
    Record original = {513, 90}, restored;
    unsigned char bytes[10];
    encode(bytes, original);
    if (!decode(bytes, sizeof bytes, &restored)) return 1;
    printf("id=%" PRIu32 " score=%" PRIu16 "\n", restored.id, restored.score);
    bytes[2] = 2;
    printf("bad version=%d\n", !decode(bytes, sizeof bytes, &restored));
    return 0;
}
```

**Predict before running:** What ten bytes would store ID 514 and score 95, and which byte controls version rejection?

Output:

```text
id=513 score=90
bad version=1
```

For ID 513 and score 90, the specified bytes are 43 46 01 00 01 02 00 00 5a 00. encode fills the array and decode reconstructs both fields. Changing byte 2 to 2 makes the version check reject the next decode. The second output line reports rejection. The binary-record project verifies independent byte fixtures and a temporary-file round trip.

### Each field has an explicit byte range

Where do the decoder’s version, ID, and score come from?

The ten-byte record begins with hexadecimal 43 46, the ASCII magic CF. Offset 2 holds version 01 and offset 3 is reserved 00. Offsets 4 through 7 hold the little-endian ID 513 as 01 02 00 00. Offsets 8 and 9 hold the little-endian score 90 as 5a 00. Changing offset 2 to 02 makes the version unsupported and the decoder rejects the record.

Each box is one byte, shown in hexadecimal. The ID starts at byte 4; the score starts at byte 8. The format requires 8-bit bytes and the exact-width integer types in the code.

**Watch for:** Do not silently accept a format version you cannot interpret. Also, a round trip alone can miss a shared mistake in encoder and decoder, so test against independently specified byte fixtures.

**Check:** Why test a known byte fixture as well as a round trip?

1. Encoder and decoder could share the same mistake
2. Round trips never exercise decoding

<details><summary>Answer</summary>

Encoder and decoder could share the same mistake. A fixed independently defined representation catches errors that two mutually consistent functions can hide.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/files-bytes/6). Change Record original = {513, 90} to {514, 95}. Write down the ten expected hexadecimal bytes, then choose Run code. Compare the decoded id= and score= fields and the bad version= result.

**Extend the example:** After the bad version printf, repeat the id and score printf with the same restored record. Predict those two fields after rejection. Use the binary-record project to test the byte fixture independently of an encode-then-decode check.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/files-bytes-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 10.7 Optional lab: Debugging C with GDB

Investigate a program that runs but calculates a wrong total. GDB can stop the program and show the values that lead to the result. This investigation is optional and runs in Browser Linux.

The program should sum 4, 8 and 12 to 24. The original prints 20. Its array accesses stay within bounds. Form a hypothesis about the missing contribution, then inspect the inputs and first loop iteration before changing the source. The lab builds with debug information so GDB can show the C variables and locations.

## Optional GDB lab: investigate, repair, verify (optional)

Run in the Browser Linux terminal with GDB; the browser CLI does not provide GDB. Starter checks initially fail on purpose. Guide and editable source: `native/debugging/basics`.

```sh
make debug-lab LAB=basics
```

### Reproduce and state a hypothesis

The editable copy is native/debugging/basics/main.c. The repair check initially fails three cases and passes the empty case. Calculate the ordinary total and form a hypothesis about the missing contribution.

```text
make debug-lab LAB=basics
make debug-check LAB=basics
```

### Open real GDB

Run this in the full Browser Linux terminal and wait for the (gdb) prompt. A breakpoint pauses at a chosen location. This command links the debug program for the guest and stops in sum_values before its total initializer.

```text
make debug-gdb LAB=basics GDB_STATIC=1
```

### Inspect the inputs and call stack

Enter one command at a time. list shows nearby source, info args shows the inputs, and backtrace shows the call chain. The @ in print *values@count is GDB syntax for viewing several elements. frame 1 selects the caller and frame 0 returns to the current function.

```text
list
info args
print *values@count
backtrace
frame 1
frame 0
```

### Pause at the first addition

Delete the first breakpoint. Set a temporary breakpoint at the addition and run the program again. GDB pauses before the first addition and removes the temporary breakpoint. Record the index, the current total and the value about to be added. Quit before rebuilding. The native guide includes single-step and watchpoint commands for local Linux or WSL.

```text
delete breakpoints
tbreak native/debugging/basics/main.c:10
run
print i
print total
print values[i]
quit
```

### Repair the source and keep the regression

After leaving GDB, edit the source and use the repair check. Then add const int extra[] = {-4, 4, 0}; alongside the other arrays. Add an else if branch matching argv[1] to "extra", and select extra and its element count as the negative case does. Rebuild with the same check command and run the executable with extra. Compare its total with your independent calculation.

```text
make debug-check LAB=basics
.build/debugging/basics/program extra
```

<details><summary>Hint and separate reference</summary>

Compare the first visited index with the array’s first element. After trying, the separate reference is available with make debug-check LAB=basics REFERENCE=1. A reference pass does not grade the student copy.

</details>

### main.c

```c
/* Deliberately faulty lab starter. All accesses stay within the array. */
#include <stddef.h>
#include <stdio.h>
#include <string.h>

/* The caller supplies a live array and values whose running totals fit in int. */
int sum_values(const int *values, size_t count) {
    int total = 0;
    for (size_t i = 1; i < count; ++i) {
        total += values[i];
    }
    return total;
}

int main(int argc, char **argv) {
    const int ordinary[] = {4, 8, 12};
    const int single[] = {7};
    const int negative[] = {-5, 2, 1};
    const int *values = ordinary;
    size_t count = sizeof ordinary / sizeof ordinary[0];
    if (argc > 1 && strcmp(argv[1], "single") == 0) {
        values = single;
        count = 1;
    } else if (argc > 1 && strcmp(argv[1], "empty") == 0) {
        count = 0;
    } else if (argc > 1 && strcmp(argv[1], "negative") == 0) {
        values = negative;
        count = sizeof negative / sizeof negative[0];
    }
    int result = sum_values(values, count);
    printf("total=%d\n", result);
    return 0;
}
```

Output:

```text
total=20
```

The original-output check reproduces total=20. The repair check expects total=24 and also tests a single value, an empty input and mixed signs. Compare your explanation with the separate reference after the investigation.

**Watch for:** A watchpoint pauses when its watched value changes. Use the program’s contract to decide whether that change was correct. A debugger edit applies to the running process. An enduring repair requires a source edit and rebuild.

**Check:** You use GDB to set total to 24 and the output becomes correct. What still needs doing?

1. Mark the defect fixed because this run passed
2. Fix the source, rebuild, and add a regression test

<details><summary>Answer</summary>

Fix the source, rebuild, and add a regression test. The debugger changed one live process. The faulty loop remains in the source until you edit it and verify the rebuilt program.

</details>

**Try:** Edit the example in Browser Linux.  For the optional repair, edit native/debugging/basics/main.c after the GDB investigation. Use the repair command to check all four cases. The original command runs the separate starter that reproduces total=20.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: debugging a program (included in the explanation above) — Look up breakpoints, stepping, backtraces, and watchpoints in the native debugger.

**Optional further reading (internet required):**

- [GDB manual: debugging a program](https://sourceware.org/gdb/current/onlinedocs/gdb.html/)

Native source: `native/examples/files-bytes-7/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-7 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

Complete the TODOs in `native/projects/binary-record`. Initial failure is expected; see the project README.

```sh
make project PROJECT=binary-record
```

Chapter workspace command: `make chapter CHAPTER=files-bytes`.

Generated from dist/part2.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/files-bytes
