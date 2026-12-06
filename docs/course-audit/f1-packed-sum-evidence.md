# Checkpoint 10 native packed SUM qualification

Scope: F1 candidate increment on `b8ae54edf7b2f4966e139ae4857277f0319547ca`
(actual accepted predecessor `4e4561075696b62615cad6cbb87c3efb6f73a444`).
This is implementation-run evidence, not independent approval, actual
i586-browser-guest acceptance, or performance measurement.

## Exact inputs and commands

On Linux x86-64, GCC Debian 14.2.0-19 and Clang Debian 19.1.7
(3+b1), target x86_64-pc-linux-gnu for Clang, the actual cumulative
ten-module reference and independent caller were built and executed:

```sh
make project PROJECT=tinydb-analytics REFERENCE=1 CC=gcc
make project PROJECT=tinydb-analytics REFERENCE=1 CC=clang
make project PROJECT=tinydb-analytics REFERENCE=1 CC='gcc -DDB_COLUMN_FORCE_PORTABLE'
python3 tools/check_tinydb_analytics.py --compiler gcc
python3 tools/check_tinydb_analytics.py --compiler clang
python3 tools/check_tinydb_analytics.py --compiler 'gcc -no-pie' --sanitize
```

The local Clang command resolved to the previously installed
Clang 19 binary; neither compiler used a compiler from an unaccepted
course branch. Compiler flags are C17, `-Wall -Wextra -Wpedantic
-Werror -g -O1`; strict reference mode adds
`-DDB_COLUMN_REQUIRE_REFERENCE_PATH`, forced portable adds
`-DDB_COLUMN_FORCE_PORTABLE`. The sanitizer run additionally uses
`-fsanitize=address,undefined -fno-omit-frame-pointer -no-pie`.
Inputs reviewed by the full checker (SHA-256 before temporary isolated
learner-edit comments):

```text
353c19cbbe39da4baf3ea4fd057b7b2f228d09af3c8e83a2bf25799758d0c878  native/projects/tinydb/.reference/analytics.c
815e10f61b0bc32f2457671215fd7f3976137d809a8fa6d42ca22b292ffdef9f  native/projects/tinydb/analytics-tests.c
a27aeb734ce1aa23d8bb46b54f6ac877fa9fe9fdf385572c002cb65175a6e3a6  tools/check_tinydb_analytics.py
```

All three complete native checker runs passed 5151 ranges in both modes,
all row counts 0–16, maximum sum 1600, independent 16-mask full-batch
sweep, fresh app action, failure preservation, unfinished module checks,
15 existing wrong-result controls, five new native controls (disabled
packed stage, wrong subtotal, wrong mask, omitted scalar tail sum, duplicate
packed and scalar addition), isolated editable learner project acceptance
and the pure portable column collaborator. Native strict reference output:

```text
analytics packed fixture: mask=5 subtotal=180; mask=10 subtotal=165; scalar tail=80
analytics range: masks=5,10,1 ids=30,50,60,80,90 count=5 sum=425 min=80 max=90; fresh count=6 sum=513
analytics oracle: 5151 ranges x 2 modes; all counts 0..16; max sum=1600
analytics packed SUM: observed every native full batch independently; scalar tail and portable agree
analytics oracle: all 16 full-batch masks
PASS TinyDB checkpoint 10: composed masks, row oracle, aggregates, fresh action and rejection
```

Forced portable reference prints the exact same row contract and no
packed observation. The test-only full-batch observer is separate from
the earlier predicate observer and is absent from production builds.

## Actual emitted instructions

The checker compiles the isolated actual analytics source to assembly
with `-S -O1` and verifies packed mask AND, two packed 32-bit additions
and shifting/shuffling. It does not inspect the column predicate listing
as evidence of SUM. After running each actual native reference, we also
inspected the linked binary using:

```sh
objdump -d --disassemble=db_column_analytics .build/projects/tinydb-analytics/reference/tests
```

Relevant excerpts (other instructions omitted):

```text
GCC 14.2:
411e: 66 0f db c4       pand   %xmm4,%xmm0
4126: 66 0f 73 d9 08    psrldq $0x8,%xmm1
412b: 66 0f fe c1       paddd  %xmm1,%xmm0
4133: 66 0f 73 d9 04    psrldq $0x4,%xmm1
4138: 66 0f fe c1       paddd  %xmm1,%xmm0

Clang 19.1.7:
4655: 66 0f db d8       pand   %xmm0,%xmm3
465d: 66 0f 73 d8 08    psrldq $0x8,%xmm0
4662: 66 0f fe c3       paddd  %xmm3,%xmm0
4666: 66 0f 70 c8 55    pshufd $0x55,%xmm0,%xmm1
466b: 66 0f fe c8       paddd  %xmm0,%xmm1
```

These are linked arithmetic instructions in the actual analytics
function under the stated compiler and flags, with independent numerical
acceptance and path observation. They are not instruction counts, latency,
throughput or hardware speed evidence.

## Non-x86 and source-only evidence

The same reference and actual independent caller were also cross-compiled
statically with Clang 19.1.7, `--target=aarch64-linux-gnu`, Debian arm64
sysroot and GNU linker 2.44, `-std=c17 -Wall -Wextra -Wpedantic -Werror -O1
-DDB_COLUMN_REQUIRE_REFERENCE_PATH`. The target preprocessor reported
`__aarch64__` and neither x86 nor SSE2. Execution of the resulting
AArch64 ELF under qemu-aarch64 10.0.13 `-cpu cortex-a53` passed the
same scalar contract, including all 16 masks, without the packed marker.
This is emulated non-x86 correctness, not physical ARM performance.

Generated source-only archive, manifest and editable-source index were
regenerated and their byte-exact bundle checks passed; the new observer
header is included. Synthetic current-frame and profile regression tests
were updated and pass with 13 project headers, rejected missing header,
and the new full-mask acceptance line. These are not actual restored guest
execution. The accepted checkpoint 9 and earlier learner/reference C
sources are unchanged. Independent browser/guest and merge gates remain
separate.

## Learner-owned transfer guide qualification

The CP10 milestone and ANALYTICS.md now distinguish the optional external
native experiment from the required portable guest contract, and direct
learners to the actual current work archive rather than the original
course source bundle. A source-only test fixture verified the documented
archive/digest commands: the frozen bundle was unpacked in a disposable
directory, the prior nine stand-in learner sources and portable analytics
were given independently distinguishable edit comments, the ten-module
student contract passed, and all ten SHA-256 entries were recorded.
Export/extract was simulated with the exact `c-foundry/` archive layout.
The external native student and reference commands passed and the compiler
reported x86-64/SSE2. Only the stand-in learner analytics.c was then changed
to the guarded implementation with a new marker; ordinary and forced-
portable student commands passed and that actual learner file's assembly
contained `pand, psrldq, paddd, psrldq, paddd`. All nine prior checksums
matched. Copying back only the revised analytics.c preserved the nine
digests and reproduced the exact new analytics SHA-256
`46d1bd34a0e710abd095f40fe811918a9aa401db1a27a29b1fade9596b3770fe`.
The simulated returned tree passed the portable learner contract, a new
ten-source manifest matched on a second archive restoration, and all ten
student contracts passed without selecting references in the restored
tree. This validates the shell/archive procedure and native/portable
source paths with simulated learner edits; it is **not** a real Browser
Linux UI export/import journey or evidence that the i586 guest ran SSE2.
