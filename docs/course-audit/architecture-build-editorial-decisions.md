# Separate compilation: contextual review (#13)

This is the fifth bounded machine-path slice. The immediate baseline for the
before/after ledger is corrected setup head
`51475400552224ece38b4f891d0c7266a7a82957`. Chapter 1 adds only a compact
follow-up link; the complete interactive model is at
`#/chapter/larger-programs/1` and `#/architecture/build`.

| Field/situation | Teaching decision and verification |
|---|---|
| Full source | Preserve three distinct complete files: a guarded header declaration, the provider definition returning 3, and main printing BASE + row_count(). Show the actual source of each separately; do not present them as one compile unit. |
| Preprocessor | Use actual separate .i files (including line metadata); show the exact selected main declaration and macro-expanded call, and the provider's actual preprocessed C. Chosen -E/-S/-c steps expose real intermediate artifacts; ordinary drivers may skip saving them. |
| Compiler / assembler | The checker consumes each .i to create its actual .s, then assembles it into the actual relocatable .o. Complete assembly listings are inspectable; assembler directives are not CPU instructions. The model is stage-by-stage rather than instruction-by-instruction. |
| Symbol and relocation | The actual nm outputs show U row_count in the caller object and T row_count in the provider. Readelf finds the actual relocation for the unresolved reference. Symbols and relocation type are compiler/target artifacts, not ISO C guarantees or physical addresses. |
| Link success and failure | Link both actual objects and inspect the linked symbol and ELF header. Omitting the provider produces an actual nonzero linker exit, no executable and a diagnostic. The stage model stops at that failure, never simulating execution of a failed build. |
| Loader and execution | Show actual ELF type/interpreter and observed program stdout. Explain that loading and runtime startup precede main, not that the model traces mapping or physical CPU behavior. The inline Wasm runner is a different target and execution environment. Deep loader mapping/ABI/instruction-stream analysis remains follow-up. |
| Transfer | Predict the provider object and stdout before checking. Default BASE=4 prints 7; deliberately edited compilation with -DBASE=9 prints 12. No arbitrary-input overflow or invalid C is executed. Keep the machine transfer mark separate from reading, preserve existing four marks and drafts. |
| Prerequisites | First-program novice path remains intact; the complete model assumes declaration/definition and separate files. The previously verified optional C-based Systems From Scratch listing reading remains optional, no required external dependency. |

## Actual evidence

- Host GCC Debian 14.2.0-19 x86_64-linux-gnu: strict C17 -O0, actual
  preprocessing/assembly/objects, U/T symbols, R_X86_64_PLT32, PIE ELF with
  /lib64/ld-linux-x86-64.so.2, stdout 7 and 12; both missing-provider links
  fail and leave no executable. Full compiler artifacts in
  .build/machine-build. Host Clang was unavailable.
- Actual self-hosted Browser Linux guest from source archive SHA-256
  `f42d6908379ed7d317dd624b6d425aa5fa3683e12af7386b8c8206d364d8b2ff`:
  GCC Alpine 15.2.0 and Clang Alpine 21.1.2, i586-alpine-linux-musl, both
  exact checker exits 0. Actual R_386_PLT32 relocation and
  /lib/ld-musl-i386.so.1 interpreter differ from the host. Both real runs
  verified 7/12 and missing-provider failure. No off-project requests.
  That earlier archive was the exact source on the first handoff. The later Clang generated-file fix and parent upload correction regenerate the source archive; current exact guest and CI results are recorded in the PR handoff.
- Reproduce using `python3 tools/check_machine_build.py --compiler gcc`
  and the Clang equivalent, from the course root. The current required
  CI also exercises those commands in native Linux and real Browser Linux.
- The current machine inventory reconciles 4,008 real authored fields and
  states; the exact before/after build delta contains 4,008 rows, and the
  earlier width and stride baselines remain checked. These mechanical
  counts are not separate independently reviewed sentences or proof of
  learner mastery. Physical-device and hardware timing claims are excluded.

## Corrected native CI finding

The prior exact head cb37c3aecdf7b7d51343e3b18dd8175c622e80af passed
GCC14.3 in native hosted CI, but Debian Clang19.1.7 rejected its own generated
GNU # line markers under -Wpedantic -Werror, specifically -Wgnu-line-marker.
Keep real line metadata, strict original C preprocessing and every other
warning. Suppress only that specific Clang diagnostic when consuming the
compiler-generated .i file. GCC recording is unaffected. This is a narrow
intermediate-file toolchain accommodation, not a weakening of C source
validation or a change to the examples. Exact new hosted CI remains required.

Current corrected source archive SHA-256: `2120aeb51bf830b2062ba32bcce6606a4285ca71cf183e47c3c3e4a7bd81362e`. The actual hosted failure specifies Clang19; local host Clang unavailable and the existing Docker image could not start due to disk capacity. Do not equate a newer guest Clang pass with the hosted Clang19 release gate.
