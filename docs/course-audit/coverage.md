# Curriculum audit coverage — source inventory

This report is mechanically reconciled against the current tree. An inventory item may be a sentence, code measurement, label, link, state, or native-source entry; counts are not a measure of learning mastery. Independent approval and current-head CI are tracked on each GitHub PR, not implied by this report.

| Part | Chapter ledgers | Reading routes | Distinct chapter-ledger routes | Current items |
|---|---:|---:|---:|---:|
| 1. Learn the language | 5 | 26 | 37 | 2550 |
| 2. Understand memory and practical C | 5 | 27 | 39 | 2356 |
| 3. Learn to reason about algorithms | 5 | 28 | 43 | 2400 |
| 4. Build data structures in C | 5 | 28 | 38 | 2372 |
| 5. Build TinyDB | 5 | 27 | 38 | 2015 |
| 6. Make the database faster and more reliable | 5 | 32 | 42 | 2290 |
| 7. Writing portable C | 8 | 41 | 58 | 4669 |
| 8. Concurrency in C | 10 | 29 | 49 | 4254 |
| 9. SIMD programming in C | 7 | 15 | 29 | 1108 |
| 10. Performance engineering | 6 | 13 | 25 | 1533 |
| 11. Advanced TinyDB | 18 | 54 | 90 | 5070 |
| **Total** | **79** | **320** | **488** | **30617** |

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
| [16. Dynamic arrays and linked lists](chapter-16.json) | 7 | 438 |
| [17. Stacks and queues](chapter-17.json) | 7 | 431 |
| [18. Hash tables](chapter-18.json) | 8 | 434 |
| [19. Trees, heaps, and ordered data](chapter-19.json) | 8 | 487 |
| [20. Graphs](chapter-20.json) | 8 | 582 |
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
| [33. Portable files, text, and platform interfaces](chapter-33.json) | 11 | 919 |
| [34. TinyDB portability audit](chapter-34.json) | 7 | 847 |
| [35. Advanced declarations and qualifiers](chapter-35.json) | 4 | 147 |
| [36. Owned flexible objects and explicit representations](chapter-36.json) | 4 | 115 |
| [37. Typed interfaces and composition](chapter-37.json) | 4 | 257 |
| [38. Building and distributing C libraries](chapter-38.json) | 10 | 1222 |
| [39. Processes, pipes, and child status](chapter-39.json) | 4 | 230 |
| [40. File descriptors and partial I/O](chapter-40.json) | 4 | 288 |
| [41. Mapped files, visibility and synchronization](chapter-41.json) | 4 | 330 |
| [42. Readiness, nonblocking I/O and signals](chapter-42.json) | 5 | 569 |
| [43. Local streams, framing and bounded exchanges](chapter-43.json) | 5 | 601 |
| [44. IPv4 loopback TCP connections and framing](chapter-44.json) | 5 | 708 |
| [45. Threads, lifetimes, and shared state](chapter-45.json) | 5 | 259 |
| [46. Locks and coordination](chapter-46.json) | 5 | 376 |
| [47. Atomics and the C memory model](chapter-47.json) | 6 | 317 |
| [48. Build a concurrent storage service](chapter-48.json) | 6 | 576 |
| [49. SIMD lanes and arithmetic](chapter-49.json) | 4 | 211 |
| [50. Compiler vectorization evidence](chapter-50.json) | 4 | 138 |
| [51. Memory bounds, alignment and masks](chapter-51.json) | 4 | 164 |
| [52. Reductions and numeric order](chapter-52.json) | 4 | 114 |
| [53. Data layout and blocks](chapter-53.json) | 4 | 122 |
| [54. Selection, gather and reduction](chapter-54.json) | 4 | 171 |
| [55. Target-specific SIMD and dispatch](chapter-55.json) | 5 | 188 |
| [56. Performance experiments and correctness](chapter-56.json) | 5 | 195 |
| [57. Compiler effects and measurement](chapter-57.json) | 4 | 454 |
| [58. Locality and bounded traversals](chapter-58.json) | 4 | 219 |
| [59. Counters and profiling evidence](chapter-59.json) | 4 | 165 |
| [60. Parallel scaling and work partitioning](chapter-60.json) | 4 | 359 |
| [61. Arithmetic intensity and resource bounds](chapter-61.json) | 4 | 141 |
| [62. Composing columnar operators](chapter-62.json) | 5 | 208 |
| [63. Filtered column aggregates](chapter-63.json) | 5 | 228 |
| [64. Richer queries](chapter-64.json) | 5 | 277 |
| [65. Typed selection and access order](chapter-65.json) | 5 | 222 |
| [66. Typed joins and bounded work](chapter-66.json) | 6 | 283 |
| [67. Multiple clients, one safe writer](chapter-67.json) | 5 | 391 |
| [68. Concurrent readers and isolation](chapter-68.json) | 5 | 327 |
| [69. Typed staged transactions](chapter-69.json) | 5 | 258 |
| [70. Bounded copied request coordinator](chapter-70.json) | 5 | 240 |
| [71. Joined analytics on immutable snapshots](chapter-71.json) | 4 | 209 |
| [72. Snapshots and versioned records](chapter-72.json) | 5 | 335 |
| [73. Recovery and maintenance](chapter-73.json) | 5 | 673 |
| [74. Retained versions and pin ownership](chapter-74.json) | 5 | 200 |
| [75. Journal bytes and independent recovery](chapter-75.json) | 5 | 212 |
| [76. Verified checkpoint and continued replay](chapter-76.json) | 4 | 157 |
| [77. Performance and reliability](chapter-77.json) | 5 | 326 |
| [78. Bounded TinyDB wire frames](chapter-78.json) | 5 | 214 |
| [79. Bounded local TinyDB service](chapter-79.json) | 6 | 310 |

## Other audited surfaces

- [Advanced C declarations, representation and interfaces](advanced-c-editorial-decisions.md): chapters 35–37; defined C17 examples, independent outputs, compile-only diagnostics, actual separate objects and library linkage. [Exact E1 delta](curriculum-advanced-c-delta.json).
- [Building and distributing C libraries](building-libraries-editorial-decisions.md): chapter 38; actual Linux ELF object/archive/shared builds, controlled loader errors, staged consumers and independent learner TinyDB contract. [Exact library delta](curriculum-building-libraries-delta.json).
- [POSIX process lifecycle](os-processes-editorial-decisions.md): chapter 39; actual local process, pipe bytes, child status, controlled failures and explicit runtime boundary. [Exact E2.1 delta](curriculum-os-processes-delta.json).
- [POSIX mapped files](os-mapping-editorial-decisions.md): chapter 41; bounded shared and private mapping, independent file bytes and synchronization scope. [Exact E2.3 delta](curriculum-os-mapping-delta.json).
- [Bounded IPv4 loopback TCP](os-loopback-editorial-decisions.md): chapter 44; actual fixed loopback listener, OS-assigned port, checked connection/accept and prior bounded frame decoder, separate incomplete EOF and cleanup. [Exact E3 delta](curriculum-os-loopback-delta.json).
- [POSIX readiness and local IPC](os-e24-editorial-decisions.md): chapters 42–43; actual local pipes, nonblocking flags, signals, socketpair directional shutdown, portable bounded framing, finite lifecycle and controlled errors. [Exact E2.4 delta](curriculum-os-e24-delta.json).
- [POSIX descriptor I/O](os-fd-io-editorial-decisions.md): chapter 40; actual bounded pipe, short reads and explicit partial/error write adapter. [Exact E2.2 delta](curriculum-os-fd-io-delta.json).
- [Retained versions and verified journal](tinydb-f4-provisional.md): checkpoints 14/15, bounded pin/history, actual same-owner typed journal and independent complete recovery/readback. [Exact provisional curriculum delta](curriculum-tinydb-journal-delta.json).
- [Bounded local stream service](tinydb-capstone-editorial-decisions.md): chapters 78–79 and checkpoint 16, exact copied framing, same journal-owner commit and independently delivered reply, local-only connections. [Exact provisional curriculum delta](curriculum-tinydb-service-delta.json).
- [Typed selection and joins](typed-operators-editorial-decisions.md): Part 11 checkpoint 11, actual typed app actions, nested/merge/hash joins and controlled native evidence. [Exact provisional curriculum delta](curriculum-typed-operators-delta.json).
- [Staged typed transactions, bounded coordinator and snapshot workers](tinydb-capstone-editorial-decisions.md): current chapters 69–71 and checkpoints 12–13, actual copied publication/generation, owner ticket/reply contract and joined analytics. [Exact provisional curriculum delta](curriculum-tinydb-owner-delta.json).
- [Composed column ranges and aggregates](column-analytics-editorial-decisions.md): Part 11, checkpoint 10, independently checked actual learner collaboration, exact unsigned aggregates and source-level work counts. [Exact curriculum delta](curriculum-column-analytics-delta.json).
- [Dedicated SIMD foundations](../simd-foundations-coverage.md): current chapters 49–52, with separate literal C oracle, actual compiler invocations, modeled traces and transfer checks.
- [SIMD applications](../simd-applications-coverage.md): current chapters 53–55, copied columns, independent masks/gather and guarded native dispatch with forced portable fallback.
- [Performance counters, scaling and intensity](performance-d2-editorial-decisions.md): current chapters 59–61; independent actual portable C and POSIX worker checks, labeled resource models and opt-in native capability/clock probes. [Exact D2 delta](curriculum-performance-d2-delta.json).
- [Performance methods, compiler evidence and locality](performance-d1-editorial-decisions.md): current chapters 56–58, exact independent native and browser outputs, emitted compiler listings, counted traversals and optional host-only monotonic-clock trials. [Exact curriculum delta](curriculum-performance-delta.json).
- [Machine execution path](architecture-pilot.json): 38039 current items across 40 route scopes, including separate dynamic embedded states and restored feedback. See [machine coverage](../architecture-coverage.md).
- [Manual and reference navigation](shared-manual-navigation.json): 8128 current items across 195 route/state scopes, including the Man (3) header link, 96 manual entries and authored surrounding guidance. Licensed imported manual bodies are preserved and checked by provenance, not rewritten. See [contextual editorial decisions](manual-editorial-decisions.md); the mechanically reconciled field count is not a count of independently reviewed sentences.

- [Landing and part hubs](shared-course-hubs.json): 3390 current fields across 24 canonical/legacy route and README scopes; actual progress states, inherited links and labels. See [contextual decisions](course-hubs-editorial-decisions.md).

- [Setup and Linux guide](shared-setup.json): 161 current fields across setup, guide, README and actual runtime command sources. See [contextual decisions and live evidence](setup-editorial-decisions.md).

- [Browser Linux source editor](shared-linux-source.json): 8712 current fields across actual launch commands, source selection, markup, browser storage, import, reset and focus states. See [contextual decisions](linux-source-editorial-decisions.md). Terminal/archive and app-status controls remain separate.

- [Command workspace](shared-workspace.json): 350 current fields across actual route labels, authored runtime templates, deterministic handler/storage fixtures and exported bytes. See [contextual decisions](workspace-editorial-decisions.md).

- [Course navigation and breadcrumbs](shared-navigation.json): 29162 current fields across 899 route/state scopes, including the inactive fallback drawer and actual lesson/practice marks. See [contextual decisions](navigation-editorial-decisions.md).

- [TinyDB capstone / checkpoints 1–16](tinydb-capstone.json): 10103 current fields across the actual capstone route, Part 5/6 project entries, editable table/query/persistence/pager/index/planner/recovery/app/column/analytics/operators/transaction/coordinator/versions/journal/service starters, callers, references and source guides/runner. See [contextual decisions](tinydb-capstone-editorial-decisions.md).

- [Optional ThreadSanitizer reading](shared-tsan.json): 112 current fields across the actual optional route, prediction and linked synchronized fixture/guide; see [contextual decisions](tsan-editorial-decisions.md).

These counts are separate from the chapter totals because the same reading content or control can appear in more than one surface.

## Remaining epic scope

- Reconcile Browser Linux (terminal and work archive controls), and shared runtime header controls, dialogs, errors, status, offline and recovery controls. Chapter-specific coverage of a control does not certify every shared runtime state.
- Extend independent transfer exercises, useful prerequisite/search paths and novice walkthroughs. Physical mobile/tablet UX and educational effectiveness remain unverified.
- Complete advanced C/OS and independent integrated acceptance of the 16 continuous learner-owned TinyDB checkpoints described in [#13](https://github.com/snowch/c-foundry/issues/13). Chapter-audit completion is not architecture or epic completion.

Regenerate after an intentional reviewed change with `node tools/report_course_audit.cjs --write`; the ordinary check verifies this document against the pinned current data.
