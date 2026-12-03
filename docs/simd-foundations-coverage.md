# Dedicated SIMD foundations in C (Part 10; #13 package B)

This part builds on the existing [machine SIMD model](https://snowch.github.io/c-foundry/#/architecture/simd). It is not a replacement for that model or a claim of physical SIMD execution, measured throughput, or a supported intrinsic library. The next application/layout and dispatch package depends on acceptance of this one.

| Chapter | Current routes | Reference and independent edit evidence |
|---|---|---|
| 45 — SIMD lanes and arithmetic | [overview](https://snowch.github.io/c-foundry/#/chapter/simd-lanes), [lanes](https://snowch.github.io/c-foundry/#/chapter/simd-lanes/1), [width](https://snowch.github.io/c-foundry/#/chapter/simd-lanes/2), [practice](https://snowch.github.io/c-foundry/#/chapter/simd-lanes/practice) | Low-32-bit vector 1,0,10,8,6; changed first addend yields 0,0,10,8,6. Count 0–5, width 4 or 2. |
| 46 — Compiler vectorization evidence | [overview](https://snowch.github.io/c-foundry/#/chapter/simd-compiler), [listing](https://snowch.github.io/c-foundry/#/chapter/simd-compiler/1), [alias contract](https://snowch.github.io/c-foundry/#/chapter/simd-compiler/2), [practice](https://snowch.github.io/c-foundry/#/chapter/simd-compiler/practice) | 2/65 vs 5/68 endpoints; independent observations of all 64 values for both inputs, odd nonuniform input, index-17 corruption control, actual edited caller listing; ordinary and disjoint destinations agree; exact in-place alias only through the ordinary loop. |
| 47 — Memory bounds, alignment and masks | [overview](https://snowch.github.io/c-foundry/#/chapter/simd-memory), [bounds](https://snowch.github.io/c-foundry/#/chapter/simd-memory/1), [masks](https://snowch.github.io/c-foundry/#/chapter/simd-memory/2), [practice](https://snowch.github.io/c-foundry/#/chapter/simd-memory/practice) | Complete batches versus tail; inclusive mask 0xa selects 1,3,4; threshold 81 selects 3. Novel nine-element input rejects wrong base, equality and omitted tail. |
| 48 — Reductions and numeric order | [overview](https://snowch.github.io/c-foundry/#/chapter/simd-reductions), [integer](https://snowch.github.io/c-foundry/#/chapter/simd-reductions/1), [floating-point](https://snowch.github.io/c-foundry/#/chapter/simd-reductions/2), [practice](https://snowch.github.io/c-foundry/#/chapter/simd-reductions/practice) | 8589934591 widened sum, explicit empty extrema; binary32 round-to-nearest ties-to-even grouping 0/1, changed ±8 grouping 1/1. |

Editable C17 programs, source traces, selected-width partition table, local C documentation and transfer checks are distinct from the machine model and from lesson completion. The selected-width model is tested through actual C edits; trace navigation depicts the original source, not edited source or physical hardware. Integer fixed-width examples require implementations providing uint32_t and uint64_t; the floating example states its target assumption and reports an outside-contract target instead of claiming a result. Restrict contract violations and out-of-bounds reads are not executed.

## Reproduction
```sh
make check-examples PART=10 CC=gcc
make check-examples PART=10 CC=clang
python3 tools/check_simd_foundations.py --compiler gcc
python3 tools/check_simd_foundations.py --compiler clang
npm run build
node tests/simd-foundations-browser.cjs
node tests/self-hosted-linux.cjs c simd
python3 tools/inspect_simd_compiler_edit.py --compiler gcc
python3 tools/inspect_simd_compiler_edit.py --compiler clang
```

The native independent checker compiles every original and literal edit at -O0, -O2 and -O3 with strict C17 warnings, records the actual compiler and target, and inspects six listings and their diagnostics for compiler chapter functions. An emitted listing is static evidence for a specific invocation; it is not proof that a particular run used all displayed instructions. The guest checker runs all original and edited examples plus boundary/negative controls at O2, and the compiler chapters at all three optimization levels with six actual listings; no substantive example or compiler-evidence case is omitted. This avoids repeating non-compiler optimization cases in emulation when native checks already execute them. Actual guest GCC/Clang checks are a required new stage in the existing architecture guest shard and full local guest journey. The focused simd mode runs the same stage after the existing real guest bootstrap; it is not a substitute for the full hosted shard. The inline runner is a different compiler/runtime and its successful output is not host-native target instruction evidence.

### Full-array and edited-source review correction

The learner endpoint output remains a compact illustration. The independent checker observes every actual output element after the unchanged add_arrays function runs: original [2..65], edited [5..68], and a nine-element nonuniform/wrapping case [9,1,116,0,41,6,130,1000,4017]. The reviewer’s interior-only mutant sets index 17 to zero while preserving both endpoints; exact GCC 14.2.0 tests at O0/O2/O3 reject it for both uniform inputs (expected 19 and 22 respectively). Browser tests separately observe all 64 original and edited values and the same interior control. The listing guide invokes the actual temporary-copy helper (also exercised by the native/guest checker), which copies the starter to original.c and changes only the caller initialization in edited.c; it prints both actual compile and listing commands, their output and diagnostics. The starter and inline draft are not overwritten. The two add_arrays listings may be identical because the edit changes main, not the kernel.

### Recorded local example (GCC 14.2.0, x86_64-linux-gnu)

All eight original and edited results matched the independent literals at each optimization level. For simd-compiler-1, GCC at -O0 gave no loop diagnostics; at -O2 the externally visible add_arrays function reported zero vectorized loops while the inlined loops in main reported vectorization. At -O3 add_arrays reported vectorized 16-byte and 8-byte loops plus runtime versioning for possible aliasing, and the listing contained paddd. For simd-compiler-2, -O2 reported zero loops in ordinary and disjoint; -O3 reported both vectorized, with ordinary versioned for possible aliasing. These observations come from the actual local compiler, default target, C17, and requested optimization levels; other compilers or flags may produce other results. No timing or physical-device inference.

Chapter inventories are [45](course-audit/chapter-45.json), [46](course-audit/chapter-46.json), [47](course-audit/chapter-47.json), [48](course-audit/chapter-48.json). The [overall source inventory](course-audit/coverage.md) reflects current routes and labels; historical originals remain pinned. Independent review and required same-head CI are separately tracked on GitHub.
