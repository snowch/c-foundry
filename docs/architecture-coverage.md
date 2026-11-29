# C and machine execution coverage map — #13 (pilot #50)

The two-slice architecture pilot #50 is merged. The [stride change ledger](course-audit/architecture-stride-delta.json) reconciles original and replacement fields against the pinned prior machine path; the current snapshot separately reconciles actual rendered states. This adds one bounded array-stride vertical slice; the architecture objective is not complete.
C Foundry teaches the local mechanisms; companion courses are optional.

| C prerequisite / stable anchor | Machine concept | Evidence and learner exercise | Database application | Status |
|---|---|---|---|---|
| first-program/1, larger-programs/1 | Source, preprocessing, assembly, object, link, loader, native vs Wasm | Intro at `#/architecture`; actual -O0/-O2 C listings, objects and executable from the pilot. Follow-up: inspect/link a multi-file example. | Build TinyDB from separate source files. | Intro implemented; source/link vertical slice planned |
| values/1, values/5, files-bytes/2–3 | Bits, widths, signed/unsigned interpretations, encoding vs arithmetic | Pilot distinguishes signed interpretation from raw bits; dedicated byte/width exercises planned. | Portable file format and bounded arithmetic. | Planned |
| control-flow/1 | Comparison flags, conditional branch, next instruction and return | `#/architecture/branch` and embedded lesson: recorded GCC x86-64 compare/branch, taken and not taken, independent x=0 transfer. | Understand predicate control path; compiler may avoid physical branch. | Implemented; state and native result checks |
| control-flow/3 | Loop control and branch state | Extend with verified loop listing and iteration prediction. | Row scan. | Planned |
| functions/2 or /3 | Calling convention, stack where needed, return and inlining | Pilot names argument/result registers and return; dedicated call/stack slice planned. | Pass row and query pointers. | Planned, pilot prerequisite |
| pointers/1 | Address vs value, load, computation, store, return | `#/architecture/pointer` and embedded lesson: valid live int, recorded four instructions, independent -2 transfer, actual C driver. | Row-field update. | Implemented; state and native result checks |
| pointers/3 | Address calculation and element stride | `#/architecture/stride` and embedded lesson: actual four-byte indexed load, 0/2/3 indexes, computed offsets/effective address, unchanged initialized array, independent byte-offset/value transfer and native target width probe. | Contiguous row and index layout. | Implemented; independent current-head review pending |

Recorded evidence: `dist/machine-evidence.js` contains actual source SHA-256,
full compiler listing, GCC version, target, command and independently executed
driver output. Run `python3 tools/check_machine_pilot.py --compiler gcc`
(or clang); review the generated assembly, object and linked executable in
`.build/machine-pilot`. The recorded x86-64 model does not infer edited
program instructions, physical memory or performance.

Verified optional destination: [Systems From Scratch — Reading a Listing](https://snowch.github.io/computer-systems/reading-a-listing/)
(HTTP 200, specific lesson; its Chapter 02 follows Chapter 00 setup and
compares C compiler listings on RISC-V and AArch64). No companion is required.
No standalone assembly or non-C course dependency.

Pilot #50 passed exact-head independent review and hosted CI and is merged. The new stride slice requires separate exact-head independent review and hosted CI. Browser
Linux is emulated, and the web runner targets Wasm. Native machine performance
is not measured by this pilot. Follow-up coverage: locality and caches,
virtual memory and TLB, pipeline and dependencies, OS process/syscall/I/O,
atomics/coherence/NUMA, SIMD and measured native performance linked to C and
TinyDB lessons. Do not count this pilot as completion of those topics.
