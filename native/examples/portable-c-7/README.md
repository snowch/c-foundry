# Encodings, locale, and safe byte classification

Complete Linux example, ready to edit and run in the browser terminal.

## 33.7 Encodings, locale, and safe byte classification

Distinguish bytes, encoded characters, and locale-dependent classification. Make the external text encoding part of the format.

Also editable and runnable inline in the browser course. This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes.

A char may be signed, and passing a negative value other than EOF to isalpha, isspace, or toupper has undefined behavior. Convert a byte through unsigned char before classification. The C locale is available on hosted implementations, while installed locale names differ by host; a named UTF-8 locale is not universally present. This example sets the C locale and counts ASCII letters in a known UTF-8 byte sequence. Applying byte-wise ctype does not decode a multibyte character, perform Unicode case folding, or count user-perceived characters. UTF-8 validation and a byte-length limit are separate policies in the audit codec. Read [printf(3), EXAMPLES](https://snowch.github.io/c-foundry/#/manual/printf.3/EXAMPLES): the pi example uses %.5f to choose five digits after the radix; adapt the idea to a two-place display of a new reading. The date example also demonstrates that a format can depend on locale; its positional argument notation is not an ISO C17 guarantee. Follow [SEE ALSO](https://snowch.github.io/c-foundry/#/manual/printf.3/SEE_ALSO) to setlocale(3), then its SEE ALSO to localeconv(3). Section 3 means a library function, not Chapter 3. These two cross-references are included offline; external destinations or unavailable manual pages are labelled by the reader. Read [setlocale(3), DESCRIPTION](https://snowch.github.io/c-foundry/#/manual/setlocale.3/DESCRIPTION) for LC_NUMERIC and [localeconv(3), SYNOPSIS](https://snowch.github.io/c-foundry/#/manual/localeconv.3/SYNOPSIS) for locale.h and the struct lconv pointer. Read its [RETURN VALUE](https://snowch.github.io/c-foundry/#/manual/localeconv.3/RETURN_VALUE) before using decimal_point: the returned data may be overwritten, so do not modify it or retain it across later locale calls. The portable C locale uses a period; optional installed locale names and runtime behavior vary.

### main.c

```c
#include <ctype.h>
#include <locale.h>
#include <stdio.h>

int main(void) {
    if (!setlocale(LC_CTYPE, "C")) return 1;
    const unsigned char text[] = {0x43, 0x68, 0x6c, 0x6f, 0xc3, 0xa9};
    size_t letters = 0;
    for (size_t i = 0; i < sizeof text; ++i)
        if (isalpha((unsigned char)text[i])) ++letters;
    printf("utf8_bytes=%zu ascii_letters=%zu\n", sizeof text, letters);
    return 0;
}
```

Output:

```text
utf8_bytes=6 ascii_letters=4
```

The literal byte array has six bytes, not a terminating zero. The supported ASCII-compatible hosts classify C,h,l,o as letters in the C locale. C3 A9 is the UTF-8 encoding of é, not two decoded characters. The unsigned-char conversion satisfies ctype's input range, not Unicode decoding.

### Byte classification does not decode Unicode

Why are there 6 UTF-8 bytes but only 4 ASCII letters?

Why are there 6 UTF-8 bytes but only 4 ASCII letters? Known UTF-8 sequence: Chloé. C uses byte offsets 0: 43; h uses byte offsets 1: 68; l uses byte offsets 2: 6C; o uses byte offsets 3: 6F; é uses byte offsets 4 through 5: C3, A9. The C-locale isalpha calls recognize C,h,l,o. The two UTF-8 bytes of é do not separately become Unicode letters. This byte-defined input is not a C-wide Unicode classifier.

The C-locale isalpha calls recognize C,h,l,o. The two UTF-8 bytes of é do not separately become Unicode letters. This byte-defined input is not a C-wide Unicode classifier. Illustration of the supplied example; edits do not update this picture.

**Watch for:** Strlen counts bytes before a zero terminator, not Unicode characters. Setting a process-global locale also affects other library calls and needs coordination in threaded programs. Compare [printf(3), ATTRIBUTES](https://snowch.github.io/c-foundry/#/manual/printf.3/ATTRIBUTES) (MT-Safe locale) with [setlocale(3), ATTRIBUTES](https://snowch.github.io/c-foundry/#/manual/setlocale.3/ATTRIBUTES) (MT-Unsafe const:locale env) and [localeconv(3), ATTRIBUTES](https://snowch.github.io/c-foundry/#/manual/localeconv.3/ATTRIBUTES) (MT-Unsafe race:localeconv locale). These are Linux documentation contracts, not ISO C guarantees. The extension is single-threaded and changes locale before formatting. Do not concurrently change the process-wide locale or use shared locale data without the required coordination; read the [offline attributes(7) course notes](https://snowch.github.io/c-foundry/#/reference/manual-attributes) and revisit this in Part 8.

**Check:** What does casting to unsigned char before isalpha accomplish?

1. It makes any byte a valid classification argument
2. It turns each UTF-8 byte into a complete Unicode character

<details><summary>Answer</summary>

It makes any byte a valid classification argument. The cast satisfies the ctype argument requirement. It does not implement Unicode decoding.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/portable-c/7). Save your current draft before restoring or editing, and paste it back when finished. Replace the two bytes 0xc3, 0xa9 with 0x65; expect utf8_bytes=5 ascii_letters=5. Separately replace them with 0x20, 0x31 (space and digit); expect 6 bytes and 4 letters. Which definition of a letter is actually tested?

**Extend the example:** Manual transfer: adapt the example’s precision to a reading of 12.5. Predict the exact reading and the snprintf count (not including the terminating zero). Use Editor tools → Export to save the current draft before replacing main.c with the full source below. Run it, then change value from 12.5 to 0.25 and 1000.5, predicting the full text and count each time. The C locale uses a period; the result must fit the bounded buffer. Restore the original starter if desired or paste the saved draft back. In native Linux or Browser Linux run python3 tools/check_manual_locale.py --compiler gcc from the course root, and repeat with clang. This checker runs all three independent C-locale cases, checks the environment-selected C case and tries de_DE.UTF-8, which is optional. If unavailable, record that result; otherwise record the actual decimal point, display and byte count without assuming the same locale exists or behaves identically in the other runtime. The inline runner is a C17 Wasm environment, not the guest. The locale selection is local to this single program process; the checker does not modify course files or your environment. Keep database interchange formats independent of user display locale.

```c
#include <locale.h>
#include <stdio.h>

int main(void) {
    /* Select a numeric locale before doing any work or starting threads. */
    const char *requested = "C";
    if (setlocale(LC_NUMERIC, requested) == NULL) {
        puts("requested locale unavailable");
        return 0;
    }

    const double value = 12.5;
    char text[32];
    int n = snprintf(text, sizeof text, "reading=%.2f", value);
    if (n < 0 || (size_t)n >= sizeof text) return 1;

    const struct lconv *format = localeconv();
    printf("radix=%s\n", format->decimal_point);
    printf("%s\ncount=%d\n", text, n);
    return 0;
}
```

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read setlocale(3)](../../manuals/setlocale.3.txt) (included) — setlocale - set the current locale
- [Read isspace(3)](../../manuals/isspace.3.txt) (included) — Check which argument values are valid and how locale affects classification.

**Optional further reading (internet required):**

- [C reference: locales](https://en.cppreference.com/w/c/locale.html)

Native source: `native/examples/portable-c-7/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=portable-c-7 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

