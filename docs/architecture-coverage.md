# C and machine execution coverage map — #13 (pilot #50)

The two-slice architecture pilot #50, stride PR #61 and width PR #62 are merged. The
[stride change ledger](course-audit/architecture-stride-delta.json) retains its
historical original/replacement fields; the [width change ledger](course-audit/architecture-width-delta.json)
extends that exact machine path with one bounded new slice. The current
snapshot separately reconciles actual rendered states. Architecture is not
complete.
C Foundry teaches the local mechanisms; companion courses are optional. See #152 RISC-V alignment below.

| C prerequisite / stable anchor | Machine concept | Evidence and learner exercise | Database application | Status |
|---|---|---|---|---|
| first-program/1, larger-programs/1 | Source, preprocessing, assembly, object, link, loader, native vs Wasm | Intro at `#/architecture`; actual -O0/-O2 C listings, objects and executable from the pilot. New `#/architecture/build` and embedded larger-programs/1 stage model: real .i, .s, .o, nm U/T, relocation, actual linked ELF type/interpreter and stdout 7/12; actual missing-provider link error. First-program/1 adds a short follow-up link. | Build TinyDB from separate source files. | Build/link/ELF overview merged in #65 after independent review and full CI; loader mapping and Wasm internals remain follow-up |
| values/5 (prerequisite values/4; related files-bytes/2) | Bits, width, signed/unsigned interpretation, safe widening | `#/architecture/width` and embedded C lesson: actual DIL sign/zero-extension to EAX, 00/7f/80/ff both modes, independently checked all 256 valid byte patterns and actual target CHAR_BIT/int width. | Interpret encoded signedness/width. | Implemented; #62 independent host/guest/browser verification and hosted CI passed, merged. Wider representation/encoding/ALU/flags follow-up planned |
| control-flow/1 | Comparison flags, conditional branch, next instruction and return | `#/architecture/branch` and embedded lesson: recorded GCC x86-64 compare/branch, taken and not taken, independent x=0 transfer. | Understand predicate control path; compiler may avoid physical branch. | Implemented; state and native result checks |
| control-flow/3 | Loop index, accumulation, comparison flags, repeated backedge and dependencies | Actual GCC x86-64 -O1 full listing, zero/one/three/four iterations, track EAX/EDX/ZF and next instruction, actual 0/0/3/6 at -O0/-O1/-O2, independent transfer. Predictor described conceptually, no accuracy/timing claim. | Row scan and accumulator. | Implemented; #68 approved and full CI passed, merged |
| control-flow/4 (links from /1 and /3) | One-bit and saturating two-bit branch prediction; actual outcome vs prediction and speculative candidate work vs committed results | Actual bounded predicate scan, GCC x86-64 -O0 jl vs -O2 setge, default TTTNTTTN/6 and edited NNNNTTNN/2, separate literal model states for five sequences and independent transfer. | Scan predicate decisions; teaching model is not a physical predictor or timing measurement. | Implemented; #112 independently approved, exact CI passed and merged at 651bcd30a8448f3a1b51e805f3ba5b5cba189fcb |
| functions/2 | Calling convention, stack where needed, return and inlining | Actual separate caller/callee compiled -O0 and -O2, linked direct call, modeled System V AMD64 argument/result and aligned RSP/return slots, outputs 8/16/−2; embedded functions/2 and standalone call. | Pass row and query pointers. | Implemented; #66 approved and full CI passed, merged |
| pointers/1 | Address vs value, load, computation, store, return | `#/architecture/pointer` and embedded lesson: valid live int, recorded four instructions, independent -2 transfer, actual C driver. | Row-field update. | Implemented; state and native result checks |
| pointers/3 | Address calculation and element stride | `#/architecture/stride` and embedded lesson: actual four-byte indexed load, 0/2/3 indexes, computed offsets/effective address, unchanged initialized array, independent byte-offset/value transfer and native target width probe. | Contiguous row and index layout. | Implemented; #61 independent approval and hosted CI passed, merged |
| structured-data/3 | Struct member offsets, alignment, interior/tail padding, array-of-struct stride and actual named field loads | Actual sizeof, _Alignof, offsetof, full GCC x86-64 -O2 listing with leaq, movl/movzbl; six valid field paths and novel four-row address/field transfer. | In-memory row layout, explicit portable field encoding; no cache claim. | Implemented; #69 independently approved, exact CI passed and merged |
| execution/1 (prerequisites arrays-strings/1, pointers/3, structured-data/3) | Spatial locality, source access order, cache lines, capacity and direct mapping | Actual equivalent C 3-by-4 traversals, observed int/row/array size and GCC -O0 scaled member access, -O2 optimized packed loads, original/edited/boundary outputs. Separate explicit two-slot/16-byte-line teaching model and independent novel 2-by-3 access/line transfer. | Row scans and contiguous columns; not a physical timing or cache-miss claim. | Implemented; #72 independently approved, exact CI passed and merged at 9c7345e |

| execution/5 (prerequisites control-flow/3, values/5, execution/1) | Data dependencies, latency and throughput | Actual equivalent one/two accumulator C modulo sums, GCC x86-64 -O0/-O2 listings, empty/one/even/odd/wrap and edited output; hypothetical in-order single-issue two-cycle pipelined addition schedule, independent new four-value ready-cycle transfer. | Multiple partial sums during a row aggregation; no measured speedup. | Implemented; #81 independently approved, exact CI passed and merged at 2a320781 |

| allocation/1 (prerequisites pointers/1, pointers/3, original allocation/1 example) | Virtual addresses, pages, frames and permissions | Actual checked C17 copy of automatic and allocated arrays, original and literal edits at -O0/-O2; separate 16-byte-page model, noncontiguous frames, permitted read/write and denied/unmapped access, novel 32-byte-page transfer. | Distinguish C buffer lifetime, cache line and logical database page from virtual mappings. | Implemented; #90 independently approved, exact CI passed and merged at ed6cc6e |

| execution/2 (prerequisites values/5, pointers/3, execution/1) | Independent SIMD lane comparisons, unsigned ordering, masks, stable indices and bounded scalar tail | Actual x86-64 GCC SSE2 listing and original/edited C results, forced portable fallback, high-bit/equality/empty/short/full/tail and two-batch oracles, defined wrong-result controls including missing batch base; separate four-lane model and independent transfer. | Separate score column, row indexes and logical count; no speedup claim. | Implemented; #95 independently approved, exact CI passed and merged at 8e8941a5 |
| atomics/1 (prerequisites threads, execution/1, atomics/3 publication follow-up) | Atomic RMW, coherence and false sharing vs data races | Actual x86-64 GCC RMW/release/acquire listing and joined original/edited C totals; simplified private-cache ownership model and independent novel transfer | Per-worker counters and valid one-shot publication; no physical placement or performance claim. | Implemented; #98 independently approved, exact hosted CI passed and merged at 322ffb63ddaf9e210926eb22138c0bf7a9a02c0d |
| structured-data/3 (layout and pointer stride prerequisites; continue to execution/1) | Cache geometry and miss classification | Synthetic 16-byte lines, two sets/two ways vs four sets/one way, true per-set LRU and equal-capacity fully associative shadow; independent address, eviction, miss-type and traversal oracles. Actual GCC listings and original/edited valid C 6-by-4 scans; native/guest compiler target distinguished from model. | Compare relative row/column source visits and explain database access order without hardware timing claims. | Implemented; #116 independently approved, exact CI passed and merged at 8efb3436. |
| allocation/1 (recorded virtual model and pointer offsets first) | Two-level translation, TLB LRU and page/protection faults | Synthetic 8-bit byte address, 16-byte page, 2-bit root/leaf indexes, two-entry fully associative TLB and permission checks even on hits. Independent literal trace and transfer; actual supported anonymous mapping and byte bounds. | OS mapping versus C object lifetime; no real physical addresses, page-walk cache or timing. | Implemented; #119 independently approved, exact CI passed and merged at 5d5e6852. |
| execution/5 (prerequisites existing accumulator pipeline model, integer conversions) | True dependencies, independent issue and ordered retirement | Actual GCC x86-64 -O0/-O2 listing and valid modulo C outputs for original/edited and boundary input; separate four-operation teaching schedule, explicit ready delays and one in-order retirement per cycle, independent changed-delay transfer and wrong-result controls. | Independent work can overlap waiting in a model; not physical timing or a full processor. | Implemented; #125 independently approved, exact-head CI passed and merged at aac497d916050c9920ff94b529832f5ff2801fb9. |
| threads/1, coordination/2, atomics/2–3 (prerequisites pointers, lifetimes, dependency scheduling and coherent atomic objects) | Hardware contexts vs physical cores, bounded latency hiding, NUMA first touch, pending stores and ordering constraints | Actual original/edited ten POSIX examples; complete recorded GCC x86-64 SC listing; separate deterministic context, page placement and store-buffer experiments with independent transfer. | A queue can be correct despite different modeled locality; a coherent location is not a global SC order; actual C synchronization proof remains primary. | Implemented locally; independent review and exact-head CI pending. |

Recorded evidence: `dist/machine-evidence.js` contains actual source SHA-256,
full compiler listing, GCC version, target, command and independently executed
driver output. The separate build evidence records exact source hashes, actual native artifacts and default/edited/missing-provider outcomes. Run `python3 tools/check_machine_build.py --compiler gcc` (or clang) locally or in Browser Linux for the build stages. Run `python3 tools/check_machine_pilot.py --compiler gcc`
(or clang); review the generated assembly, object and linked executable in
`.build/machine-pilot`. The recorded x86-64 model does not infer edited
program instructions, physical memory or performance.

Verified optional destination: [Systems From Scratch — Reading a Listing](https://snowch.github.io/computer-systems/reading-a-listing/)
(HTTP 200, specific lesson; its Chapter 02 follows Chapter 00 setup and
compares C compiler listings on RISC-V and AArch64). No companion is required.
No standalone assembly or non-C course dependency. The targeted RISC-V Assembly Lab lessons below are optional explorations, not mandatory prerequisites.

Pilot #50 passed exact-head independent review and hosted CI and is merged. Stride #61 also merged after independent approval and hosted CI. Width #62 also merged after actual host/guest verification and exact hosted CI. Separate compilation #65 merged after exact hosted CI; call #66 and loop #68 also merged after independent review and exact CI; layout #69 also merged after independent review and exact CI; locality #72 passed independent review and exact CI and merged. The bounded dependency/latency slice #81 merged after independent review and all required CI. The virtual translation slice #90 merged after independent review and exact CI. The bounded SIMD filter slice #95 merged after independent approval and all required exact-head CI. Browser
Linux is emulated, and the web runner targets Wasm. Native machine performance
is not measured by this pilot. Follow-up coverage: deeper cache hierarchies and controlled native locality measurements,
demand paging and deeper page-table/TLB behavior, deeper pipeline stages, branch speculation and additional out-of-order constraints, OS process/syscall/I/O,
deeper coherence protocols, NUMA, deeper SIMD and measured native performance linked to C and
TinyDB lessons. Do not count this pilot as completion of those topics.

Chapter contents links identify each related C reading before opening a separate architecture exploration. Standalone models name that related reading and offer a stable return to its chapter contents; the machine path menu is expandable. The multicore collection stays available at `#/architecture/multicore`; its individual contexts, placement and buffers routes use the same existing model, evidence and saved transfer check.

## #152: RISC-V alignment and edited-source evidence

RISC-V Assembly Lab is the common teaching vocabulary for foundational
instruction-level concepts. All earlier independent transfer checks continue
to follow their real recorded listings. They remain offline C Foundry
explorations; replacing their x86-64 register/PC/flag/stack state with
plausible-looking RISC-V mnemonics would make the existing evidence and checks
false. The RISC-V connections therefore explicitly teach analogous ISA/ABI
operations first, then link the particular companion lesson in a new tab.
No assembly-course completion is required. Use the original C Foundry tab
to return to the lesson and its saved work. The new
`#/architecture/riscv-listings` route is reachable from Contents and the
machine introduction and gives an actual current-source handoff; it is not an
extra numbered C lesson or a machine-transfer completion mark.

Every evidence family in `dist/*-evidence.js` below records GCC 14.2.0,
target `x86_64-linux-gnu`, System V AMD64 (all prior artifacts retained).
No architecture-neutral trace is converted to a purported instruction listing.

| Existing route / evidence family | Disposition and target-semantic review |
|---|---|
| build / build-evidence | Preserve actual separate Linux ELF stages, symbol and relocation evidence. Link C/assembly interoperability; xv6 has a different loader/runtime contract. |
| pointer / machine-evidence | RISC-V address in a0; lw sign-extends 32 bits, addiw sign-extends a word result, sw stores low 32 bits. Preserve actual RDI/EAX movl model and driver. Link load/store (eight-byte lesson, distinguish word width). |
| branch / machine-evidence | RISC-V beq/bne compares two registers; no x86 zero-flag register. Preserve actual cmpl/je and ZF. Link branch/next PC. |
| stride / machine-evidence | On RV64 a 4-byte element stride can use slli by 2, add, lw. Preserve actual combined AMD64 scaled load, derive effective address without inventing registers. Link array indexing. |
| width / machine-evidence | RV64 lb/lbu sign/zero extend bytes in memory; narrow integer arguments are widened under the psABI. Preserve DIL to EAX movsbl/movzbl and C17 range/byte oracles. Link load/store. |
| call / call-evidence | RV64 integer a0–a7, a0/a1 returns, jal/jalr/ra and 16-byte-aligned sp; a non-leaf function preserves ra when needed. Preserve actual AMD64 call/ret pushed return slot, stack alignment, direct linked call and compiler-dependent frame. Link argument convention and mixed C/assembly. |
| loop / loop-evidence | RV64 index/accumulator registers, arithmetic and branch comparing registers; preserve actual x86 EAX/EDX and conditional ZF, loop guard and complete input oracles. Link loop sum (its C equivalent counts 1 through N, not our 0 through count−1). |
| layout / layout-evidence | RV64 address + stride + field displacement and explicit load; layout must be checked on every ABI. Preserve recorded AMD64 sizeof/alignment/offsets, leaq, movl and movzbl. Link aggregate layout and ABI. |
| locality / locality-evidence | Architecture-neutral source visit trace, synthetic cache, separately recorded AMD64 optimized/nonoptimized access listings. Link cache mapping/LRU; not a trace of physical misses. |
| cache-geometry / cache-geometry-evidence | Architecture-neutral set/way and shadow LRU; preserve actual source scans and AMD64 listings at both levels, model not a particular target cache. Link cache mapping/LRU. |
| predictor / predictor-evidence | Source outcomes and hypothetical one-/two-bit state are architecture-neutral; preserve AMD64 jl vs setge example, which illustrates optimizer branch removal, not actual prediction. Link branch prediction. |
| pipeline / pipeline-evidence and scheduler-evidence | Architecture-neutral ready/issue/retirement models, not mapped to machine opcodes or physical timing. Retain actual AMD64 -O0/-O2 unsigned arithmetic and scheduling listings. Link five-stage pipeline; the companion is a different idealized model. |
| virtual / virtual source and checker | Architecture-neutral virtual page/frame/protection model; keep actual C17 automatic/allocation copy and outputs. No inference about physical addresses. No required companion link. |
| tlb / tlb-evidence | Keep synthetic two-level translation and LRU, actual Linux/macOS mapping API, AMD64 listings. Page sizes and table geometries are target/OS-specific. No required companion link. |
| simd / simd-evidence | Preserve actual SSE2 target-specific compare, movemask/ordered index and bounded scalar fallback; no claim that same instructions run in Wasm or RISC-V. Link RVV masks/strip-mining as conceptual only: RVV is not RV64GC. Part 9's SSE2, NEON, AVX2, Wasm SIMD and scalar examples remain guarded target-specific; #151 owns actual edited Wasm SIMD. |
| coherence / coherence-evidence | Preserve x86 lock xaddl and ordinary movl release/acquire choices using target ordering guarantees; C memory order is portable, instruction choice is not. Synthetic cache ownership is independent, no real sharing/timing claim. |
| multicore / multicore-evidence | Preserve deterministic SMT/context, NUMA and pending-store models and all POSIX source/output oracles; x86 xchgl SC store and movl load are specific compiler evidence, not a generic RISC-V ordering recipe. |

Additional C examples in Part 7 teach observable behavior under optimization
with actual native C compiler instructions as separate evidence. Part 9
compiler-vectorization lesson compares native target diagnostics/listing and
bounded results; no claim of an RVV execution path. Native Browser Linux is
an emulated 32-bit x86 Linux system, the inline C runner emits WebAssembly,
and the RISC-V Assembly Lab emulates RV64GC / LP64D xv6; none measures native
physical RISC-V hardware timing. A direct probe of bundled browser Clang
8.0.1 with `-cc1 -triple riscv64-unknown-elf -S -O2 -std=c17 -ffreestanding`
rejected that target ("No available targets are compatible with triple").
Its x86_64-unknown-linux-gnu listing succeeded. No generic compiler runtime
change is needed; actual RISC-V work uses the companion and optional local
qualified cross compiler.

Published links verified directly on 2026-12-05, all HTTP 200 with matching
lesson titles: 2.9 branch-next-pc, 2.11 loop-sum, 4.2 load-store-eight-bytes,
4.5 array-indexing, 5.2 argument-return-convention, 5.6
c-assembly-interoperability, 5.7 aggregate-layout-abi, 7.2
five-stage-pipeline, 7.5 branch-prediction-model, 7.7 cache-mapping-lru, and
9.5 vector-mask-strip-mining (model only). The Playground and workbench
instructions were also inspected. The companion release observed:
`f652ac03da0e921b6ba191b0160aac54568b954efc7adc2a5dbee2ab810c7442`.
Its [toolchain notice](https://snowch.github.io/riscv-assembly-lab/releases/f652ac03da0e921b6ba191b0160aac54568b954efc7adc2a5dbee2ab810c7442/NOTICE.md)
identifies TinyCC from commit
`8cffa69ed303d80206b7cb6e6e3737506243777c`, flags
`-c -nostdinc -fno-common`, and GNU binutils 2.46.0.20260210
(`riscv64-linux-gnu`, RV64GC/LP64D) linking xv6 programs and disassembling
the actual executable. TinyCC does not expose an optimization selector or
C-source line mappings. The C Foundry route never claims to generate a live
listing itself or to run edited source in the recorded x86 models.
