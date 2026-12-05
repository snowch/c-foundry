# #152 edited-source evidence

Implementation verification, 2026-12-05. This report is not the output of
a learner's build and is not presented in place of the current-source
workflow. The recorded models and transfer checks remain separate.

## Actual browser source export and companion execution

The Playwright check `tests/architecture-riscv-browser.cjs` downloaded the
starter and edited source from the dedicated C Foundry editor, compared
complete byte content, and saved the files using `RISCV_EXPORT_DIR`.
The exported source contained 124 bytes in each case.

| Exported file | SHA-256 | Source expression | Observed RV64 a0 |
|---|---|---|---|
| original.c | 608520ed19a0c1df1e11fc15e9bc6b9bf7592b428f6fd9acde7dfe22c4a4a8af | b * 2 | 20 |
| edited.c | 4319490bf70059de8e7e1c111fc5c624ad169f4fb4c377b5aaf12b3efd0daf29 | b * 3 | 25 |

The separately opened **actual published** RISC-V Assembly Lab Playground
(release f652ac03da0e921b6ba191b0160aac54568b954efc7adc2a5dbee2ab810c7442)
imported each file as its own C function project. The setup supplied
a0=7 and a1=5; both fresh emulated xv6 runs finished and the captured
register observation was immediately after the function, before the
supplied reporter. The displayed C-used-in-build matched each actual
imported file. The TinyCC version provenance and flags are in
[coverage](architecture-coverage.md#152-risc-v-alignment-and-edited-source-evidence):
`-c -nostdinc -fno-common`; actual GNU objdump from GNU binutils
2.46.0.20260210. The listing below identifies differences at the
multiplication, not invented one-to-one source mappings:

| Original | Edited |
|---|---|
| 10270: slli a0,a0,0x1 | 10270: addiw a1,zero,3 |
| | 10274: mul a0,a0,a1 |
| 10280: add a0,a0,a1 | 10284: add a0,a0,a1 |
| 10284: addi a0,a0,3 | 10288: addi a0,a0,3 |
| 10294: ret | 10298: ret |

The independent transfer repeated the edited source with a0=2 and a1=9; the actual captured a0 was 32. A separate imported copy without the return semicolon produced the Lab compiler diagnostic ("%c expected"), no register result, and both C-used-in-build and Machine instructions reported "Not compiled yet". No stale successful listing was accepted.

Both listings show a 48-byte stack frame via `addi sp,sp,-48`, actual
saved ra/s0 with sd and restored with ld, and loads/stores of the inputs
and adjusted value. The compiled listing is actual disassembly of the
successful build, not a trace of individual source lines. The external
UI did not expose Download ELF in the tested Playground view; the actual
GNU objdump view and register capture were independently observed.

## Same source and actual optimization comparison

Debian clang 19.1.7 (3+b1), requested target riscv64-unknown-elf, ISA
RV64GC, calling convention LP64D. Run from an empty directory containing
the two exported files:

```sh
clang --target=riscv64-unknown-elf -march=rv64gc -mabi=lp64d -std=c17 -ffreestanding -Wall -Wextra -Werror -O0 -S original.c -o original-O0.s
clang --target=riscv64-unknown-elf -march=rv64gc -mabi=lp64d -std=c17 -ffreestanding -Wall -Wextra -Werror -O2 -S original.c -o original-O2.s
clang --target=riscv64-unknown-elf -march=rv64gc -mabi=lp64d -std=c17 -ffreestanding -Wall -Wextra -Werror -O0 -S edited.c -o edited-O0.s
clang --target=riscv64-unknown-elf -march=rv64gc -mabi=lp64d -std=c17 -ffreestanding -Wall -Wextra -Werror -O2 -S edited.c -o edited-O2.s
```

The observed `-O0` listings have 48-byte stack frames containing ra, s0,
inputs and the adjusted value. The `-O2` listings do not have stack loads
or stores. The complete function instructions at `-O2` were:

```asm
# original
slli a1,a1,1
add a0,a0,a1
addi a0,a0,3
ret

# edited
slli a2,a1,1
add a0,a0,a1
add a0,a0,a2
addi a0,a0,3
ret
```

The changed expression requires one additional addition in this Clang
listing. TinyCC instead used multiplication for the edited source. These
are different correct compiler choices. The local checker independently
read the emitted assembly and examined actual `-c` objects: little-endian
ELF64, e_machine=243 (RISC-V), double-float ABI flag (LP64D). Removed return
semicolon was rejected with "expected ';' after return statement" and no
listing was created. No claim that these local listings were executed on
physical RV64 hardware; the observed 20/25 are from the TinyCC-generated
ELF in the companion's actual emulated guest.

## Reproduction

The current source and external run are real, but external availability is
not a prerequisite for the offline C curriculum or its normal CI. From a
built C Foundry site:

```sh
mkdir -p /tmp/foundry-rv-exports
RISCV_EXPORT_DIR=/tmp/foundry-rv-exports node tests/architecture-riscv-browser.cjs
python3 tests/architecture-riscv-listing.py /tmp/foundry-rv-exports --compiler clang
RISCV_EXPORT_DIR=/tmp/foundry-rv-exports node tests/architecture-riscv-companion-live.cjs
```

The first check is part of the normal architecture browser suite and
checks keyboard/touch downloads, responsive links, byte-exact changes,
route reentry and reload, no script injection, independent completion,
offline in-tab navigation and export, and blocked-storage recovery.
The second requires a local qualified RISC-V Clang; the third is opt-in
because it loads a separate published site and actual browser runtime.

## ISA/ABI and preserved model review

The local comparisons explicitly place the RV64 instruction vocabulary
before each recorded foundational x86-64 model on its standalone route.
The existing model steps, listings, input fixtures and transfer answers
are still x86-64, not ports or live RISC-V traces. The exact target and its
ABI remain visible with each recording. The RISC-V explanatory sketches
describe instruction operations, not purported compiler output. The actual
current-source listings are obtained only through the dedicated experiment.

Semantics cross-checked against the official
[RV32I instruction definitions](https://docs.riscv.org/reference/isa/unpriv/rv32.html),
[RV64I word and memory instruction definitions](https://docs.riscv.org/reference/isa/unpriv/rv64.html),
and [RISC-V ELF psABI](https://riscv-non-isa.github.io/riscv-elf-psabi-doc/),
all HTTP 200. In particular the branch registers are compared directly,
RV64 W arithmetic sign-extends, lb/lbu and lw/lwu extend to XLEN, a0–a7 are
argument registers, ra is x1, and standard ABI stack entry alignment is
128 bits. This does not assert every C operation becomes those instructions.

## Restart safety and historical audit

A browser fault injection blocks writes only to the independent RISC-V
draft key. The edited draft remains exportable after navigation. On the
function-call model (not the editor route), the actual managed restart
adapter refuses both its direct save and PREPARE_RESTART request; the
beforeunload guard also prevents silent loss. After storage is restored,
the adapter retries and verifies exact durable read-back before permitting
restart, and reload/reentry restores the same edited bytes.

The changed-only audit reconstructs the exact corrected #150 predecessor
(b703622b50dd3f213fd20d1bf18e0dbd39104df9): 38,039 canonical
route/source/field-value pairs. The canonical SHA-256 of sorted JSON pairs
is 552edac55d11d8f6e70ccad5ad4f09b782fb03d4ce289e60add3e42c3d8a9040.
The required audit always checks this pinned digest and field count,
including in shallow/source-only CI; it additionally checks exact Git
comparison when that historical object is available, or requires it
for explicit --baseline. Mutation tests reject altered rationale and
counterfeit predecessor values. The RISC-V, navigation and multicore
delta chains passed both against the full Git history and in an isolated
source-only Git checkout with no historical objects.
