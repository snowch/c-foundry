# Chapter 49: Compiler vectorization evidence

Part 9: SIMD programming in C. Teaching baseline: C17.

Separate C semantics, optimization decisions and actual target instructions. Learn to inspect a compiler without assuming a particular optimization.

## Outcomes

- Compare actual compiler output at different optimization levels.
- State the non-overlap contract for a restricted pointer.
- Keep a valid ordinary C fallback for overlapping operands.
- Contrast actual x86-64 System V and AArch64 AAPCS64 compiler listings from one valid C function.

## 49.1 From a scalar loop to target code

An optimizing compiler may transform an ordinary loop; the resulting code must preserve the required C observable behavior.

The function receives distinct initialized arrays in this invocation. The compiler can choose scalar operations, vector operations or a runtime-checked combination. Inspect actual diagnostics and assembly in Browser Linux. [Optimization and observable behavior](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/3) provides the prerequisite.

### Record the actual compiler

In Browser Linux, from the repository root, record GCC version and target. The commands use the copied native starter, not your inline editor draft.

```text
gcc --version
gcc -dumpmachine
```

### Compare unoptimized and optimized listings

Output files go into a temporary directory. Inspect add_arrays at each level; report whether the loop was vectorized, missed or not mentioned. Repeat with -O2 in place of -O3.

```text
d=$(mktemp -d)
gcc -std=c17 -O0 -S native/examples/simd-compiler-1.c -o "$d/o0.s"
gcc -std=c17 -O3 -fopt-info-vec-all -S native/examples/simd-compiler-1.c -o "$d/o3.s"
cat "$d/o0.s" "$d/o3.s"
```

### Clang is a separate observation

If Clang is available, record its version and target and inspect its own loop diagnostics. A missing report is not evidence of vectorization.

```text
clang --version
clang -dumpmachine
clang -std=c17 -O3 -Rpass=loop-vectorize -Rpass-missed=loop-vectorize -S native/examples/simd-compiler-1.c -o "$d/clang.s"
cat "$d/clang.s"
```

### Compile the edited caller in a temporary copy

From the repository root in Browser Linux, run the helper below. It copies the native starter to original.c in a fresh temporary directory, changes exactly b[i] = 2; to b[i] = 5; in edited.c, compiles and runs both copies at -O3, and prints the exact source paths, compiler commands, diagnostics and both assembly listings. Expect first=2 last=65 and first=5 last=68. Compare main as well as add_arrays: this edit changes the caller initialization, not the add_arrays loop, so the loop listing may be identical. The helper reproduces only this specified edit, not arbitrary inline changes; it leaves the native starter and your inline draft unchanged and removes only its temporary copies. If you have Clang, repeat with --compiler clang.

```text
python3 tools/inspect_simd_compiler_edit.py --compiler gcc
```

### main.c

```c
#include <stdint.h>
#include <inttypes.h>
#include <stddef.h>
#include <stdio.h>

void add_arrays(uint32_t *out, const uint32_t *a,
                const uint32_t *b, size_t n) {
    for (size_t i = 0; i < n; ++i)
        out[i] = (uint32_t)((uint64_t)a[i] + b[i]);
}
int main(void) {
    uint32_t a[64], b[64], out[64];
    for (size_t i = 0; i < 64; ++i) {
        a[i] = (uint32_t)i;
        b[i] = 2;
    }
    add_arrays(out, a, b, 64);
    printf("first=%" PRIu32 " last=%" PRIu32 "\n", out[0], out[63]);
    return 0;
}
```

**Predict before running:** Predict the first and last outputs without knowing the compiler.

Output:

```text
first=2 last=65
```

The initialized input at index 63 is 63. Adding 2 gives 65. The separately visible add_arrays function gives a stable listing target even when main is optimized. The first and last values are a compact illustration, not a full correctness check; the independent native checker checks every element for the original, edited and nonuniform inputs.

**Watch for:** Optimization flags alone do not prove that a vector instruction executed, and the browser inline compiler need not have the guest compiler’s target or optimization options.

**Check:** Which evidence can show a compiler chose vector instructions for this function?

1. The C loop alone
2. The target assembly listing and optimization report
3. The word SIMD in the lesson

<details><summary>Answer</summary>

The target assembly listing and optimization report. A listing and report describe a specific compiler invocation and target.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-compiler/1). Change b[i] = 2 to b[i] = 5 in the inline editor. Predict first=5 last=68 and run. For actual compiler listings of that edit, follow the temporary-copy guide in Browser Linux; it does not transfer or overwrite your inline draft.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: warning options (included in the explanation above) — Look up a diagnostic option and the conditions it reports.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [GCC manual: warning options](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)

Native source: `native/examples/simd-compiler-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-compiler-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 49.2 Restricted pointers and valid overlap

Help the compiler only when the caller can meet the access contract.

For this example, the restricted function requires disjoint output and input arrays. The ordinary version accepts exact in-place alias because each iteration reads and writes the same index; it does not promise arbitrary partial overlap behaves like a snapshot. Read [representation and aliasing](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/2).

### main.c

```c
#include <stdint.h>
#include <inttypes.h>
#include <stddef.h>
#include <stdio.h>

void ordinary(uint32_t *out, const uint32_t *in, size_t n) {
    for (size_t i = 0; i < n; ++i)
        out[i] = (uint32_t)((uint64_t)in[i] + 3);
}
void disjoint(uint32_t *restrict out, const uint32_t *restrict in, size_t n) {
    for (size_t i = 0; i < n; ++i)
        out[i] = (uint32_t)((uint64_t)in[i] + 3);
}
static void show(const char *label, const uint32_t *a) {
    printf("%s: %" PRIu32 " %" PRIu32 " %" PRIu32 "\n",
           label, a[0], a[1], a[2]);
}
int main(void) {
    uint32_t input[] = {1, 4, 7}, output[3], reference[3];
    ordinary(reference, input, 3);
    disjoint(output, input, 3);
    show("ordinary", reference);
    show("disjoint", output);
    ordinary(input, input, 3);
    show("in-place", input);
    return 0;
}
```

**Predict before running:** Predict all three lines. Which call changes input itself?

Output:

```text
ordinary: 4 7 10
disjoint: 4 7 10
in-place: 4 7 10
```

Both distinct destinations receive the same reference values. The in-place call uses only ordinary, so the array is updated safely under the exact-alias contract.

**Watch for:** Never test the restricted function with the same array for out and in. A violated restrict contract can cause undefined behavior.

**Check:** Which call meets the stated restricted-function contract?

1. disjoint(input,input,3)
2. disjoint(output,input,3)
3. Both

<details><summary>Answer</summary>

disjoint(output,input,3). Only distinct initialized input and separate destination satisfy this contract.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-compiler/2). Change the first 1 in input to 10. All three lines should start with 13. Restore after the run.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: warning options (included in the explanation above) — Look up a diagnostic option and the conditions it reports.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [GCC manual: warning options](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)

**Use the documentation (optional):** Does optimization change the required observable behavior of a defined program?

<details><summary>Compare your answer</summary>

The implementation may transform the program, but it must respect the requirements for observable behavior of defined C code.

</details>

Native source: `native/examples/simd-compiler-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-compiler-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 49.3 Same C, two ISAs and ABIs

The same valid C source has different register assignments and instruction spellings on x86-64 and AArch64.

Read [Pointer load/store](https://snowch.github.io/c-foundry/#/architecture/pointer) and [Function calls and return](https://snowch.github.io/c-foundry/#/architecture/call) first. Both use a recorded x86-64 System V listing and step through architectural state. Here, the unsigned add-and-read function updates a live writable object and returns its new value. Unsigned addition wraps when necessary. LISTING_ONLY omits just the driver and its standard library include so the identical function can be compiled for a second target without a foreign system library. A listing is not execution.

### Read the two actual optimized functions

These are complete instruction bodies for Clang 19.1.7, -ffreestanding -std=c17 -Wall -Wextra -Wpedantic -Werror -O2 -DLISTING_ONLY, x86_64-linux-gnu and aarch64-linux-gnu. What: the x86 add reads the object as a memory operand; the ARM ldr reads it into W9 before register arithmetic and str writes it back. Why: the same C update and result can use different ISA operations. Trace the initial value 10 and the argument 7 to the returned register and stored object.

```text
x86-64 System V · add_read
movl %esi, %eax
addl (%rdi), %eax
movl %eax, (%rdi)
retq

AArch64 AAPCS64 · add_read
ldr w9, [x0]
mov x8, x0
add w0, w9, w1
str w0, [x8]
ret
```

### Compare the actual -O0 and -O2 stack use

At -O0 x86 uses RBP and spills both arguments; AArch64 explicitly reserves 16 bytes and saves X0 and W1. At -O2 neither leaf needs these argument spills. In the separate -O2 caller, x86 pushq supplies alignment space and callq pushes the continuation; AArch64 stp saves X29/X30 and bl places the continuation into X30. This evidence is not a trace of a physical CPU. Identify the return result in EAX/W0.

```text
x86-64 -O0 excerpt
movq %rdi, -8(%rbp)
movl %esi, -12(%rbp)

AArch64 -O0 excerpt
sub sp, sp, #16
str x0, [sp, #8]
str w1, [sp, #4]

x86-64 -O2 double_next
pushq %rax
callq plus_one@PLT
addl %eax, %eax
popq %rcx
retq

AArch64 -O2 double_next
stp x29, x30, [sp, #-16]!
mov x29, sp
bl plus_one
lsl w0, w0, #1
ldp x29, x30, [sp], #16
ret
```

### Actual native and cross compiler evidence

Download the complete recorded listings below, including both optimization levels for add_read, double_next and plus_one, source hashes, flags and the compiler identity. The host process is a KVM x86-64 Linux virtual machine. The native unsigned add and actual separate-call driver results are verified independently; cross assembly is explicitly not execution. The native source archive includes native/architecture/compiler-depth/clang-19-listings.txt.

```text
python3 tools/check_compiler_simd_depth.py --compiler cc --cross-compiler clang
```

### Native x86-64 and AArch64 hosts

Run the same checker on a compatible native Linux or macOS host with a working C17 compiler. Record its target and OS. The default correctness phase does not require an ARM machine. If cross clang is absent, the checker reports a skip; do not claim that target was executed or infer the Apple ABI from Linux AAPCS64.

### main.c

```c
/* Only valid writable unsigned objects are passed to add_read. */
unsigned add_read(unsigned *p, unsigned q) {
    *p += q;
    return *p;
}

#ifndef LISTING_ONLY
#include <stdio.h>
int main(void) {
    unsigned value = 10;
    unsigned result = add_read(&value,7);
    printf("stored=%u returned=%u\n",value,result);
    return 0;
}
#endif
```

**Predict before running:** If the starting value is 30 and the argument is 7, what must be returned and what must be stored on either target?

Output:

```text
stored=17 returned=17
```

The stored value and returned value must both be 17. On the recorded x86-64 Linux System V ABI the pointer arrives in RDI, the unsigned argument in ESI, and the unsigned result in EAX; on the AArch64 Linux AAPCS64 ABI these are X0, W1 and W0 respectively. The pointer is 64 bits, the unsigned object 32 bits on both recorded targets. The -O0 listings save incoming values on the stack; the -O2 listings reduce the work to register arithmetic and one memory update. In the separate caller example the x86 call saves the return address on the stack; AArch64 bl writes the link register X30 (a non-leaf function may save it). Both ABIs require suitable stack alignment at calls. AArch64 Linux is not every ARM ABI, and macOS uses platform-specific conventions; the exact listing and compiler flags matter.

**Watch for:** Do not identify an ISA with a particular ABI or assume a compiler must create a frame for every C function. The recorded cross-target assembly was not executed on ARM hardware. Browser Linux emulates a guest x86 target, inline compilation targets WebAssembly, and a native Linux VM does not prove physical performance.

**Check:** In the recorded AArch64 ABI, where does the unsigned result arrive?

1. W0
2. RDI
3. The first stack argument

<details><summary>Answer</summary>

W0. The recorded AAPCS64 convention returns this 32-bit unsigned value in W0. X0 initially held the pointer; the register may be reused.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/simd-compiler/3). Change value to 30 and predict stored=37 returned=37. Then inspect both -O0 and -O2 native/cross listings. Mark where the pointer lives, where the value loads/adds/stores, and how each result reaches the caller.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: warning options (included in the explanation above) — Look up a diagnostic option and the conditions it reports.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [GCC manual: warning options](https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html)

Native source: `native/examples/simd-compiler-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=simd-compiler-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Compare compiler decisions for two valid array loops.

1. Run both readings and compare reference outputs.
2. Use the documented compiler-report commands against both native examples. Record compiler identity and target.
3. Change the starting value in the alias example from 1 to 10. Predict the second array before running.
4. From the two-ISA reading, compare pointer/argument/result registers at -O0 and -O2 and distinguish native execution from cross assembly.

### Check your work

- Both disjoint paths produce the same elementwise output.
- Exact in-place alias is used only by the ordinary C function.
- A report or listing is evidence for that invocation, not a universal SIMD or speed claim.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=simd-compiler-2
```

Chapter workspace command: `make chapter CHAPTER=simd-compiler`.

Generated from dist/part10.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/simd-compiler
