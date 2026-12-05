# Testing, sanitizers, portability, and browser runtime limits

Complete Linux example, ready to edit and run in the browser terminal.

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

