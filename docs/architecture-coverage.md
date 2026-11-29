# C and machine execution coverage map — #13 (pilot #50)

The two-slice architecture pilot #50 and stride PR #61 are merged. The
[stride change ledger](course-audit/architecture-stride-delta.json) retains its
historical original/replacement fields; the [width change ledger](course-audit/architecture-width-delta.json)
extends that exact machine path with one bounded new slice. The current
snapshot separately reconciles actual rendered states. Architecture is not
complete.
C Foundry teaches the local mechanisms; companion courses are optional.

| C prerequisite / stable anchor | Machine concept | Evidence and learner exercise | Database application | Status |
|---|---|---|---|---|
| first-program/1, larger-programs/1 | Source, preprocessing, assembly, object, link, loader, native vs Wasm | Intro at `#/architecture`; actual -O0/-O2 C listings, objects and executable from the pilot. Follow-up: inspect/link a multi-file example. | Build TinyDB from separate source files. | Intro implemented; source/link vertical slice planned |
| values/5 (prerequisite values/4; related files-bytes/2) | Bits, width, signed/unsigned interpretation, safe widening | `#/architecture/width` and embedded C lesson: actual DIL sign/zero-extension to EAX, 00/7f/80/ff both modes, independently checked all 256 valid byte patterns and actual target CHAR_BIT/int width. | Interpret encoded signedness/width. | Implemented; independent current-head review pending. Wider representation/encoding/ALU/flags follow-up planned |
| control-flow/1 | Comparison flags, conditional branch, next instruction and return | `#/architecture/branch` and embedded lesson: recorded GCC x86-64 compare/branch, taken and not taken, independent x=0 transfer. | Understand predicate control path; compiler may avoid physical branch. | Implemented; state and native result checks |
| control-flow/3 | Loop control and branch state | Extend with verified loop listing and iteration prediction. | Row scan. | Planned |
| functions/2 or /3 | Calling convention, stack where needed, return and inlining | Pilot names argument/result registers and return; dedicated call/stack slice planned. | Pass row and query pointers. | Planned, pilot prerequisite |
| pointers/1 | Address vs value, load, computation, store, return | `#/architecture/pointer` and embedded lesson: valid live int, recorded four instructions, independent -2 transfer, actual C driver. | Row-field update. | Implemented; state and native result checks |
| pointers/3 | Address calculation and element stride | `#/architecture/stride` and embedded lesson: actual four-byte indexed load, 0/2/3 indexes, computed offsets/effective address, unchanged initialized array, independent byte-offset/value transfer and native target width probe. | Contiguous row and index layout. | Implemented; #61 independent approval and hosted CI passed, merged |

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

Pilot #50 passed exact-head independent review and hosted CI and is merged. Stride #61 also merged after independent approval and hosted CI. The new width slice requires separate exact-head independent review and hosted CI. Browser
Linux is emulated, and the web runner targets Wasm. Native machine performance
is not measured by this pilot. Follow-up coverage: locality and caches,
virtual memory and TLB, pipeline and dependencies, OS process/syscall/I/O,
atomics/coherence/NUMA, SIMD and measured native performance linked to C and
TinyDB lessons. Do not count this pilot as completion of those topics.
