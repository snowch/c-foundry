# Text and binary streams, LF and CRLF

Complete Linux example, ready to edit and run in the browser terminal.

## 33.5 Text and binary streams, LF and CRLF

Choose text mode for logical text and binary mode for specified bytes. Treat line-ending normalization as an explicit input policy.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

Text mode may translate newline characters to the host representation; its saved position need not be a physical byte count. Binary mode preserves specified octets. The helper accepts an already complete field in writable storage with at least n+1 bytes; it removes one ending LF or CRLF, retains a lone CR and writes a terminating zero at the new end. It does not detect a truncated line. The stored format’s line framing is explicit. Locale-specific display and platform text translation are separate concerns; do not infer a complete record from either.

### main.c

```c
#include <stdio.h>
#include <string.h>

size_t strip_line_ending(char *text, size_t n) {
    if (n && text[n-1] == '\n') {
        --n;
        if (n && text[n-1] == '\r') --n;
    }
    text[n] = 0;
    return n;
}
int main(void) {
    char lf[] = "Ada\n", crlf[] = "Ada\r\n", lone[] = "Ada\r";
    size_t a = strip_line_ending(lf, strlen(lf));
    size_t b = strip_line_ending(crlf, strlen(crlf));
    size_t d = strip_line_ending(lone, strlen(lone));
    printf("lf=%zu crlf=%zu equal=%d lone_cr=%zu\n", a, b, strcmp(lf, crlf) == 0, d);
    return 0;
}
```

Output:

```text
lf=3 crlf=3 equal=1 lone_cr=4
```

Both supported terminators produce the same three-character record. The lone CR remains part of a four-byte payload. The caller owns an array with space for text[n]; this helper does not establish that fgets supplied an entire untruncated record.

### LF and CRLF end at the same text boundary

Which bytes does strip_line_ending remove?

Which bytes does strip_line_ending remove? Input bytes; Recognized ending; Returned text length. Ada \n; LF removed; 3; Ada \r \n; CRLF removed; 3; Ada \r; No LF: lone CR retained; 4. . . Spaces in this display separate the text from escape labels; they are not extra input bytes. The helper writes \0 at the new end. Text-mode translation is a separate host behavior.

Spaces in this display separate the text from escape labels; they are not extra input bytes. The helper writes \0 at the new end. Text-mode translation is a separate host behavior. Illustration of the supplied example; edits do not update this picture.

**Watch for:** Never strip all trailing whitespace from a field unless the grammar permits losing those characters. A buffer ending without LF may be the final complete record or only a prefix of a long line.

**Check:** Which mode preserves a byte-defined database file on Windows as well as Unix?

1. Binary mode, such as rb and wb
2. Text mode because a newline always occupies one byte

<details><summary>Answer</summary>

Binary mode, such as rb and wb. Binary mode avoids text-stream translations; the format still needs explicit widths, encoding, and validation.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/portable-c/5). Save your current draft before restoring or editing, and paste it back when finished. Change lone from Ada\r to Ada with no ending; Run code and expect lone_cr=3. Separately use an empty string for lone; expect lone_cr=0. Explain why only a final LF (optionally preceded by CR) changes the length.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/portable-c-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

