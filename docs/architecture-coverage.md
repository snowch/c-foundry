# C and machine execution coverage map — #13 (pilot #50)

The two-slice architecture pilot #50, stride PR #61 and width PR #62 are merged. The
[stride change ledger](course-audit/architecture-stride-delta.json) retains its
historical original/replacement fields; the [width change ledger](course-audit/architecture-width-delta.json)
extends that exact machine path with one bounded new slice. The current
snapshot separately reconciles actual rendered states. Architecture is not
complete.
C Foundry teaches the local mechanisms; companion courses are optional.

| C prerequisite / stable anchor | Machine concept | Evidence and learner exercise | Database application | Status |
|---|---|---|---|---|
| first-program/1, larger-programs/1 | Source, preprocessing, assembly, object, link, loader, native vs Wasm | Intro at `#/architecture`; actual -O0/-O2 C listings, objects and executable from the pilot. New `#/architecture/build` and embedded larger-programs/1 stage model: real .i, .s, .o, nm U/T, relocation, actual linked ELF type/interpreter and stdout 7/12; actual missing-provider link error. First-program/1 adds a short follow-up link. | Build TinyDB from separate source files. | Build/link/ELF overview merged in #65 after independent review and full CI; loader mapping and Wasm internals remain follow-up |
| values/5 (prerequisite values/4; related files-bytes/2) | Bits, width, signed/unsigned interpretation, safe widening | `#/architecture/width` and embedded C lesson: actual DIL sign/zero-extension to EAX, 00/7f/80/ff both modes, independently checked all 256 valid byte patterns and actual target CHAR_BIT/int width. | Interpret encoded signedness/width. | Implemented; #62 independent host/guest/browser verification and hosted CI passed, merged. Wider representation/encoding/ALU/flags follow-up planned |
| control-flow/1 | Comparison flags, conditional branch, next instruction and return | `#/architecture/branch` and embedded lesson: recorded GCC x86-64 compare/branch, taken and not taken, independent x=0 transfer. | Understand predicate control path; compiler may avoid physical branch. | Implemented; state and native result checks |
| control-flow/3 | Loop index, accumulation, comparison flags, repeated backedge and dependencies | Actual GCC x86-64 -O1 full listing, zero/one/three/four iterations, track EAX/EDX/ZF and next instruction, actual 0/0/3/6 at -O0/-O1/-O2, independent transfer. Predictor described conceptually, no accuracy/timing claim. | Row scan and accumulator. | Implemented; #68 approved and full CI passed, merged |
| control-flow/4 (links from /1 and /3) | One-bit and saturating two-bit branch prediction; actual outcome vs prediction and speculative candidate work vs committed results | Actual bounded predicate scan, GCC x86-64 -O0 jl vs -O2 setge, default TTTNTTTN/6 and edited NNNNTTNN/2, separate literal model states for five sequences and independent transfer. | Scan predicate decisions; teaching model is not a physical predictor or timing measurement. | Implemented in current package; independent review and exact CI pending |
| functions/2 | Calling convention, stack where needed, return and inlining | Actual separate caller/callee compiled -O0 and -O2, linked direct call, modeled System V AMD64 argument/result and aligned RSP/return slots, outputs 8/16/−2; embedded functions/2 and standalone call. | Pass row and query pointers. | Implemented; #66 approved and full CI passed, merged |
| pointers/1 | Address vs value, load, computation, store, return | `#/architecture/pointer` and embedded lesson: valid live int, recorded four instructions, independent -2 transfer, actual C driver. | Row-field update. | Implemented; state and native result checks |
| pointers/3 | Address calculation and element stride | `#/architecture/stride` and embedded lesson: actual four-byte indexed load, 0/2/3 indexes, computed offsets/effective address, unchanged initialized array, independent byte-offset/value transfer and native target width probe. | Contiguous row and index layout. | Implemented; #61 independent approval and hosted CI passed, merged |
| structured-data/3 | Struct member offsets, alignment, interior/tail padding, array-of-struct stride and actual named field loads | Actual sizeof, _Alignof, offsetof, full GCC x86-64 -O2 listing with leaq, movl/movzbl; six valid field paths and novel four-row address/field transfer. | In-memory row layout, explicit portable field encoding; no cache claim. | Implemented; #69 independently approved, exact CI passed and merged |
| execution/1 (prerequisites arrays-strings/1, pointers/3, structured-data/3) | Spatial locality, source access order, cache lines, capacity and direct mapping | Actual equivalent C 3-by-4 traversals, observed int/row/array size and GCC -O0 scaled member access, -O2 optimized packed loads, original/edited/boundary outputs. Separate explicit two-slot/16-byte-line teaching model and independent novel 2-by-3 access/line transfer. | Row scans and contiguous columns; not a physical timing or cache-miss claim. | Implemented; #72 independently approved, exact CI passed and merged at 9c7345e |

| execution/5 (prerequisites control-flow/3, values/5, execution/1) | Data dependencies, latency and throughput | Actual equivalent one/two accumulator C modulo sums, GCC x86-64 -O0/-O2 listings, empty/one/even/odd/wrap and edited output; hypothetical in-order single-issue two-cycle pipelined addition schedule, independent new four-value ready-cycle transfer. | Multiple partial sums during a row aggregation; no measured speedup. | Implemented; #81 independently approved, exact CI passed and merged at 2a320781 |

| allocation/1 (prerequisites pointers/1, pointers/3, original allocation/1 example) | Virtual addresses, pages, frames and permissions | Actual checked C17 copy of automatic and allocated arrays, original and literal edits at -O0/-O2; separate 16-byte-page model, noncontiguous frames, permitted read/write and denied/unmapped access, novel 32-byte-page transfer. | Distinguish C buffer lifetime, cache line and logical database page from virtual mappings. | Implemented; #90 independently approved, exact CI passed and merged at ed6cc6e |

| execution/2 (prerequisites values/5, pointers/3, execution/1) | Independent SIMD lane comparisons, unsigned ordering, masks, stable indices and bounded scalar tail | Actual x86-64 GCC SSE2 listing and original/edited C results, forced portable fallback, high-bit/equality/empty/short/full/tail and two-batch oracles, defined wrong-result controls including missing batch base; separate four-lane model and independent transfer. | Separate score column, row indexes and logical count; no speedup claim. | Implemented; #95 independently approved, exact CI passed and merged at 8e8941a5 |
| atomics/1 (prerequisites threads, execution/1, atomics/3 publication follow-up) | Atomic RMW, coherence and false sharing vs data races | Actual x86-64 GCC RMW/release/acquire listing and joined original/edited C totals; simplified private-cache ownership model and independent novel transfer | Per-worker counters and valid one-shot publication; no physical placement or performance claim. | Implemented; #98 independently approved, exact hosted CI passed and merged at 322ffb63ddaf9e210926eb22138c0bf7a9a02c0d |

Recorded evidence: `dist/machine-evidence.js` contains actual source SHA-256,
full compiler listing, GCC version, target, command and independently executed
driver output. The separate build evidence records exact source hashes, actual native artifacts and default/edited/missing-provider outcomes. Run `python3 tools/check_machine_build.py --compiler gcc` (or clang) locally or in Browser Linux for the build stages. Run `python3 tools/check_machine_pilot.py --compiler gcc`
(or clang); review the generated assembly, object and linked executable in
`.build/machine-pilot`. The recorded x86-64 model does not infer edited
program instructions, physical memory or performance.

Verified optional destination: [Systems From Scratch — Reading a Listing](https://snowch.github.io/computer-systems/reading-a-listing/)
(HTTP 200, specific lesson; its Chapter 02 follows Chapter 00 setup and
compares C compiler listings on RISC-V and AArch64). No companion is required.
No standalone assembly or non-C course dependency.

Pilot #50 passed exact-head independent review and hosted CI and is merged. Stride #61 also merged after independent approval and hosted CI. Width #62 also merged after actual host/guest verification and exact hosted CI. Separate compilation #65 merged after exact hosted CI; call #66 and loop #68 also merged after independent review and exact CI; layout #69 also merged after independent review and exact CI; locality #72 passed independent review and exact CI and merged. The bounded dependency/latency slice #81 merged after independent review and all required CI. The virtual translation slice #90 merged after independent review and exact CI. The bounded SIMD filter slice #95 merged after independent approval and all required exact-head CI. Browser
Linux is emulated, and the web runner targets Wasm. Native machine performance
is not measured by this pilot. Follow-up coverage: deeper cache hierarchies and controlled native locality measurements,
multi-level page tables, demand paging and TLB, deeper pipeline stages, branch speculation and out-of-order execution, OS process/syscall/I/O,
deeper coherence protocols, NUMA, deeper SIMD and measured native performance linked to C and
TinyDB lessons. Do not count this pilot as completion of those topics.
