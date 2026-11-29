# Function calls and returns (#13)

Immediate baseline: merged main `5ae9507e5cac7a0eab1c4a4e82a31d45980c1fba`
(#65). This bounded sixth machine slice is embedded in functions/2 (passing
arguments by value) and on the standalone machine path. The earlier four
instruction slices and build-stage slice retain their exact before/after
ledgers and distinct progress keys.

| Field | Contextual decision |
|---|---|
| Full source | Present separate header, caller, callee and driver. The checker compiles separate translation units without link-time optimization at -O0 and -O2, runs both and verifies actual results for 3, 7 and -2, including both callee and caller values. Small inputs are an explicit precondition, so no overflow experiment is executed. |
| Actual ABI | Host GCC Debian 14.2.0 x86-64 System V AMD64 passes int in EDI and returns in EAX. The assembly references plus_one@PLT; actual linked disassembly resolves the direct call to plus_one. Other targets and optimizations need not use these locations. |
| RSP and control | Illustrative virtual addresses are aligned before nested call; call pushes an eight-byte symbolic continuation, ret advances RSP and resumes the caller. The previously live outer return slot and nested return slot are shown at stable locations. Old bytes need not be erased after return. This models normal valid call/return, not arbitrary stack memory or runtime tracing. |
| Optimization | Compare full -O0 frame-pointer and spill listing with the actual -O2 aligned stack adjustment and leaf callee. C parameters and lifetime are abstract concepts; frame-pointer use and memory allocation are implementation choices. |
| Transfer and UX | Independent unfamiliar entry RSP 12296: predict nested call RSP 12280, immediate ret RSP 12288, resumed instruction, and live outer slot. Actual valid arithmetic calls still check both callee/caller outputs and a negative case. Keep previous five flags and C lesson drafts; opposite-edge step controls, accessible What/Why and textual state table. |
| Native versus guest | The complete checker reproduces compiler and linked artifacts with GCC or Clang. Browser Linux runs a different i586 target, so its ABI/listings may differ; Wasm and physical host timing are not inferred. |

The current rendered field ledger, exact prior/current call delta, historical
build/width/stride deltas, independent state oracles and source mutations
cover this bounded slice. The counts are inventory aid, not independent
sentence review or learner mastery. Further loop control, optimizer allocation,
VM/cache/OS/SIMD/performance and learner-owned TinyDB remain open scope.

Review correction: the previous arithmetic-only graded question was insufficient to assess ABI mechanism understanding. The new illustrative 0x3008 entry is not a selectable model input; independent wrong-answer checks cover alignment, nested return, continuation and slot liveness. Prior transfer/draft keys remain unchanged.
