# Curriculum audit coverage — source inventory

This report is mechanically reconciled against the current tree. An inventory item may be a sentence, code measurement, label, link, state, or native-source entry; counts are not a measure of learning mastery. Independent approval and current-head CI are tracked on each GitHub PR, not implied by this report.

| Part | Chapter ledgers | Reading routes | Distinct chapter-ledger routes | Current items |
|---|---:|---:|---:|---:|
| 1. Learn the language | 5 | 26 | 37 | 2550 |
| 2. Understand memory and practical C | 5 | 27 | 39 | 2356 |
| 3. Learn to reason about algorithms | 5 | 28 | 43 | 2400 |
| 4. Build data structures in C | 5 | 28 | 43 | 2732 |
| 5. Build TinyDB | 5 | 27 | 38 | 2015 |
| 6. Make the database faster and more reliable | 5 | 32 | 42 | 2290 |
| 7. Writing portable C | 7 | 33 | 48 | 3461 |
| 8. Concurrency in C | 10 | 29 | 49 | 4291 |
| 9. SIMD programming in C | 7 | 20 | 34 | 1454 |
| 10. Performance engineering | 6 | 13 | 25 | 2197 |
| 11. Advanced TinyDB | 18 | 54 | 90 | 4942 |
| **Total** | **78** | **317** | **488** | **30688** |

Every expected overview, reading and listed graded exercise route is present in its chapter ledger. Project/workshop and optional explorer routes are counted where covered by the chapter.

| Chapter | Routes in ledger | Current items |
|---|---:|---:|
| [1. Your first C program](chapter-01.json) | 8 | 713 |
| [2. Values, types, and expressions](chapter-02.json) | 7 | 326 |
| [3. Decisions and repetition](chapter-03.json) | 7 | 378 |
| [4. Functions and program structure](chapter-04.json) | 8 | 458 |
| [5. Arrays and strings](chapter-05.json) | 7 | 675 |
| [6. Pointers](chapter-06.json) | 7 | 446 |
| [7. Dynamic memory and ownership](chapter-07.json) | 8 | 455 |
| [8. Structured data](chapter-08.json) | 8 | 462 |
| [9. Building larger programs](chapter-09.json) | 7 | 390 |
| [10. Files, bytes, and reliable C](chapter-10.json) | 9 | 603 |
| [11. Correctness and Big O](chapter-11.json) | 10 | 642 |
| [12. Searching](chapter-12.json) | 8 | 359 |
| [13. Sorting](chapter-13.json) | 11 | 645 |
| [14. Recursion and divide and conquer](chapter-14.json) | 7 | 355 |
| [15. Problem-solving strategies](chapter-15.json) | 7 | 399 |
| [16. Dynamic arrays and linked lists](chapter-16.json) | 8 | 509 |
| [17. Stacks and queues](chapter-17.json) | 8 | 500 |
| [18. Hash tables](chapter-18.json) | 9 | 501 |
| [19. Trees, heaps, and ordered data](chapter-19.json) | 9 | 557 |
| [20. Graphs](chapter-20.json) | 9 | 665 |
| [21. A database from first principles](chapter-21.json) | 7 | 366 |
| [22. Rows and in-memory tables](chapter-22.json) | 8 | 434 |
| [23. Tokenizing and parsing commands](chapter-23.json) | 7 | 336 |
| [24. Query execution](chapter-24.json) | 8 | 482 |
| [25. Persistent storage](chapter-25.json) | 8 | 397 |
| [26. Organizing pages](chapter-26.json) | 8 | 422 |
| [27. B+ tree indexes](chapter-27.json) | 8 | 447 |
| [28. Choosing an execution plan](chapter-28.json) | 8 | 392 |
| [29. Transactions and recovery](chapter-29.json) | 8 | 424 |
| [30. Final project: ship your database](chapter-30.json) | 10 | 605 |
| [31. How C has evolved](chapter-31.json) | 5 | 329 |
| [32. What C guarantees](chapter-32.json) | 13 | 833 |
| [33. Portable files, text, and platform interfaces](chapter-33.json) | 11 | 933 |
| [34. TinyDB portability audit](chapter-34.json) | 7 | 847 |
| [35. Advanced declarations and qualifiers](chapter-35.json) | 4 | 147 |
| [36. Owned flexible objects and explicit representations](chapter-36.json) | 4 | 115 |
| [37. Typed interfaces and composition](chapter-37.json) | 4 | 257 |
| [38. Processes, pipes, and child status](chapter-38.json) | 4 | 230 |
| [39. File descriptors and partial I/O](chapter-39.json) | 4 | 288 |
| [40. Mapped files, visibility and synchronization](chapter-40.json) | 4 | 330 |
| [41. Readiness, nonblocking I/O and signals](chapter-41.json) | 5 | 569 |
| [42. Local streams, framing and bounded exchanges](chapter-42.json) | 5 | 601 |
| [43. IPv4 loopback TCP connections and framing](chapter-43.json) | 5 | 708 |
| [44. Threads, lifetimes, and shared state](chapter-44.json) | 5 | 270 |
| [45. Locks and coordination](chapter-45.json) | 5 | 390 |
| [46. Atomics and the C memory model](chapter-46.json) | 6 | 329 |
| [47. Build a concurrent storage service](chapter-47.json) | 6 | 576 |
| [48. SIMD lanes and arithmetic](chapter-48.json) | 4 | 211 |
| [49. Compiler vectorization evidence](chapter-49.json) | 5 | 214 |
| [50. Memory bounds, alignment and masks](chapter-50.json) | 4 | 164 |
| [51. Reductions and numeric order](chapter-51.json) | 4 | 114 |
| [52. Data layout and blocks](chapter-52.json) | 4 | 122 |
| [53. Selection, gather and reduction](chapter-53.json) | 6 | 314 |
| [54. Target-specific SIMD and dispatch](chapter-54.json) | 7 | 315 |
| [55. Performance experiments and correctness](chapter-55.json) | 5 | 195 |
| [56. Compiler effects and measurement](chapter-56.json) | 4 | 1076 |
| [57. Locality and bounded traversals](chapter-57.json) | 4 | 243 |
| [58. Counters and profiling evidence](chapter-58.json) | 4 | 183 |
| [59. Parallel scaling and work partitioning](chapter-59.json) | 4 | 359 |
| [60. Arithmetic intensity and resource bounds](chapter-60.json) | 4 | 141 |
| [61. Composing columnar operators](chapter-61.json) | 5 | 208 |
| [62. Filtered column aggregates](chapter-62.json) | 5 | 200 |
| [63. Richer queries](chapter-63.json) | 5 | 277 |
| [64. Typed selection and access order](chapter-64.json) | 5 | 198 |
| [65. Typed joins and bounded work](chapter-65.json) | 6 | 281 |
| [66. Multiple clients, one safe writer](chapter-66.json) | 5 | 391 |
| [67. Concurrent readers and isolation](chapter-67.json) | 5 | 327 |
| [68. Typed staged transactions](chapter-68.json) | 5 | 254 |
| [69. Bounded copied request coordinator](chapter-69.json) | 5 | 235 |
| [70. Joined analytics on immutable snapshots](chapter-70.json) | 4 | 204 |
| [71. Snapshots and versioned records](chapter-71.json) | 5 | 335 |
| [72. Recovery and maintenance](chapter-72.json) | 5 | 660 |
| [73. Retained versions and pin ownership](chapter-73.json) | 5 | 195 |
| [74. Journal bytes and independent recovery](chapter-74.json) | 5 | 188 |
| [75. Verified checkpoint and continued replay](chapter-75.json) | 4 | 150 |
| [76. Performance and reliability](chapter-76.json) | 5 | 326 |
| [77. Bounded TinyDB wire frames](chapter-77.json) | 5 | 208 |
| [78. Bounded local TinyDB service](chapter-78.json) | 6 | 305 |

## Other audited surfaces

- [Compiler and SIMD evidence depth](../compiler-simd-depth.md): actual x86-64/AArch64 compiler listings, live population count, staged shuffle/scatter, guarded AVX512F tails and scalable SVE/Wasm; [Exact provisional curriculum delta](curriculum-compiler-simd-depth-delta.json) and [machine route link](architecture-compiler-depth-delta.json).
- [G4A independent collection transfer](../collection-transfer-design.md): three actual graded TODO exercises across lists, queues and hash tables, literal output/identity and rejection controls; original workshops retained. [Exact predecessor delta](g4a-transfer-delta.json).
- [G4B independent tree/graph transfer](../tree-graph-transfer-design.md): two additional actual graded TODO exercises, full record selection and canonical dependency order under bounded inputs; original workshops retained. [Exact predecessor delta](g4b-transfer-delta.json).
- [G4C integrated learner journeys and delayed retrieval](../content-completion.md): eight genuinely missing prediction readings and actual source/feedback/navigation retention; separate existing independent native and cumulative guest contracts. [Exact predecessor delta](g4c-delayed-retrieval-delta.json).
- [Advanced C declarations, representation and interfaces](advanced-c-editorial-decisions.md): chapters 35–37; defined C17 examples, independent outputs, compile-only diagnostics, actual separate objects and library linkage. [Exact E1 delta](curriculum-advanced-c-delta.json).
- [POSIX process lifecycle](os-processes-editorial-decisions.md): chapter 38; actual local process, pipe bytes, child status, controlled failures and explicit runtime boundary. [Exact E2.1 delta](curriculum-os-processes-delta.json).
- [POSIX mapped files](os-mapping-editorial-decisions.md): chapter 40; bounded shared and private mapping, independent file bytes and synchronization scope. [Exact E2.3 delta](curriculum-os-mapping-delta.json).
- [Bounded IPv4 loopback TCP](os-loopback-editorial-decisions.md): chapter 43; actual fixed loopback listener, OS-assigned port, checked connection/accept and prior bounded frame decoder, separate incomplete EOF and cleanup. [Exact E3 delta](curriculum-os-loopback-delta.json).
- [POSIX readiness and local IPC](os-e24-editorial-decisions.md): chapters 41–42; actual local pipes, nonblocking flags, signals, socketpair directional shutdown, portable bounded framing, finite lifecycle and controlled errors. [Exact E2.4 delta](curriculum-os-e24-delta.json).
- [POSIX descriptor I/O](os-fd-io-editorial-decisions.md): chapter 39; actual bounded pipe, short reads and explicit partial/error write adapter. [Exact E2.2 delta](curriculum-os-fd-io-delta.json).
- [Retained versions and verified journal](tinydb-f4-provisional.md): checkpoints 14/15, bounded pin/history, actual same-owner typed journal and independent complete recovery/readback. [Exact provisional curriculum delta](curriculum-tinydb-journal-delta.json).
- [Bounded local stream service](tinydb-capstone-editorial-decisions.md): chapters 77–78 and checkpoint 16, exact copied framing, same journal-owner commit and independently delivered reply, local-only connections. [Exact provisional curriculum delta](curriculum-tinydb-service-delta.json).
- [Typed selection and joins](typed-operators-editorial-decisions.md): Part 11 checkpoint 11, actual typed app actions, nested/merge/hash joins and controlled native evidence. [Exact provisional curriculum delta](curriculum-typed-operators-delta.json).
- [Staged typed transactions, bounded coordinator and snapshot workers](tinydb-capstone-editorial-decisions.md): current chapters 68–70 and checkpoints 12–13, actual copied publication/generation, owner ticket/reply contract and joined analytics. [Exact provisional curriculum delta](curriculum-tinydb-owner-delta.json).
- [Composed column ranges and aggregates](column-analytics-editorial-decisions.md): Part 11, checkpoint 10, independently checked actual learner collaboration, exact unsigned aggregates and source-level work counts. [Exact curriculum delta](curriculum-column-analytics-delta.json).
- [Dedicated SIMD foundations](../simd-foundations-coverage.md): current chapters 48–51, with separate literal C oracle, actual compiler invocations, modeled traces and transfer checks.
- [SIMD applications](../simd-applications-coverage.md): current chapters 52–54, copied columns, independent masks/gather and guarded native dispatch with forced portable fallback.
- [Performance counters, scaling and intensity](performance-d2-editorial-decisions.md): current chapters 58–60; independent actual portable C and POSIX worker checks, labeled resource models and opt-in native capability/clock probes. [Exact D2 delta](curriculum-performance-d2-delta.json).
- [Residual performance evidence depth](../performance-depth.md): linked LTO, bounded rotating working-set sweep, explicit sampled-path widths, and actual learner-owned TinyDB corpus/snapshot comparisons; independently checked outputs and opt-in native observations. [Exact provisional depth delta](curriculum-performance-depth-delta.json).
- [Optional native prefetch comparison](native-prefetch-evidence.md): actual independently checked hint/no-hint kernels with qualified compiler and linked instructions, documented virtual-host intervals and no physical claim. [Exact provisional delta](native-prefetch-delta.json).
- [Performance methods, compiler evidence and locality](performance-d1-editorial-decisions.md): current chapters 55–57, exact independent native and browser outputs, emitted compiler listings, counted traversals and optional host-only monotonic-clock trials. [Exact curriculum delta](curriculum-performance-delta.json).
- [Machine execution path](architecture-pilot.json): 37683 current items across 37 route scopes, including separate dynamic embedded states and restored feedback. See [machine coverage](../architecture-coverage.md).
- [Manual and reference navigation](shared-manual-navigation.json): 8145 current items across 195 route/state scopes, including the Man (3) header link, 96 manual entries and authored surrounding guidance. Licensed imported manual bodies are preserved and checked by provenance, not rewritten. See [contextual editorial decisions](manual-editorial-decisions.md); the mechanically reconciled field count is not a count of independently reviewed sentences.

- [Landing and part hubs](shared-course-hubs.json): 3326 current fields across 24 canonical/legacy route and README scopes; actual progress states, inherited links and labels. See [contextual decisions](course-hubs-editorial-decisions.md).

- [Setup and Linux guide](shared-setup.json): 161 current fields across setup, guide, README and actual runtime command sources. See [contextual decisions and live evidence](setup-editorial-decisions.md).

- [Browser Linux source editor](shared-linux-source.json): 8624 current fields across actual launch commands, source selection, markup, browser storage, import, reset and focus states. See [contextual decisions](linux-source-editorial-decisions.md). Terminal/archive and app-status controls remain separate.

- [Command workspace](shared-workspace.json): 350 current fields across actual route labels, authored runtime templates, deterministic handler/storage fixtures and exported bytes. See [contextual decisions](workspace-editorial-decisions.md).

- [Course navigation and breadcrumbs](shared-navigation.json): 29039 current fields across 909 route/state scopes, including the inactive fallback drawer, actual independent lesson/practice marks and bounded concept search in the owner index. See [contextual decisions](navigation-editorial-decisions.md).

- [TinyDB capstone / checkpoints 1–16](tinydb-capstone.json): 10269 current fields across the actual capstone route, Part 5/6 project entries, editable table/query/persistence/pager/index/planner/recovery/app/column/analytics/operators/transaction/coordinator/versions/journal/service starters, callers, references and source guides/runner. See [contextual decisions](tinydb-capstone-editorial-decisions.md).

- [Optional ThreadSanitizer reading](shared-tsan.json): 112 current fields across the actual optional route, prediction and linked synchronized fixture/guide; see [contextual decisions](tsan-editorial-decisions.md).

These counts are separate from the chapter totals because the same reading content or control can appear in more than one surface.

## Remaining epic scope

- Reconcile Browser Linux (terminal and work archive controls), and shared runtime header controls, dialogs, errors, status, offline and recovery controls. Chapter-specific coverage of a control does not certify every shared runtime state.
- Extend remaining independent transfer exercises and novice walkthroughs; local concept discovery and optional prerequisite links are audited in the existing owner contents index. Physical mobile/tablet UX and educational effectiveness remain unverified.
- Complete advanced C/OS and independent integrated acceptance of the 16 continuous learner-owned TinyDB checkpoints described in [#13](https://github.com/snowch/c-foundry/issues/13). Chapter-audit completion is not architecture or epic completion.

Regenerate after an intentional reviewed change with `node tools/report_course_audit.cjs --write`; the ordinary check verifies this document against the pinned current data.
