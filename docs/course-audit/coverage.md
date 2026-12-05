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
| 7. Writing portable C | 7 | 33 | 48 | 3303 |
| 8. Concurrency in C | 7 | 20 | 34 | 2376 |
| 9. SIMD programming in C | 7 | 15 | 29 | 1108 |
| 10. Performance engineering | 6 | 13 | 25 | 1533 |
| 11. Advanced TinyDB | 6 | 18 | 30 | 2311 |
| **Total** | **63** | **267** | **408** | **24974** |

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
| [33. Portable files, text, and platform interfaces](chapter-33.json) | 11 | 847 |
| [34. TinyDB portability audit](chapter-34.json) | 7 | 775 |
| [35. Advanced declarations and qualifiers](chapter-35.json) | 4 | 147 |
| [36. Owned flexible objects and explicit representations](chapter-36.json) | 4 | 115 |
| [37. Typed interfaces and composition](chapter-37.json) | 4 | 257 |
| [38. Processes, pipes, and child status](chapter-38.json) | 4 | 230 |
| [39. File descriptors and partial I/O](chapter-39.json) | 4 | 288 |
| [40. Mapped files, visibility and synchronization](chapter-40.json) | 4 | 330 |
| [41. Threads, lifetimes, and shared state](chapter-41.json) | 5 | 259 |
| [42. Locks and coordination](chapter-42.json) | 5 | 376 |
| [43. Atomics and the C memory model](chapter-43.json) | 6 | 317 |
| [44. Build a concurrent storage service](chapter-44.json) | 6 | 576 |
| [45. SIMD lanes and arithmetic](chapter-45.json) | 4 | 211 |
| [46. Compiler vectorization evidence](chapter-46.json) | 4 | 138 |
| [47. Memory bounds, alignment and masks](chapter-47.json) | 4 | 164 |
| [48. Reductions and numeric order](chapter-48.json) | 4 | 114 |
| [49. Data layout and blocks](chapter-49.json) | 4 | 122 |
| [50. Selection, gather and reduction](chapter-50.json) | 4 | 171 |
| [51. Target-specific SIMD and dispatch](chapter-51.json) | 5 | 188 |
| [52. Performance experiments and correctness](chapter-52.json) | 5 | 195 |
| [53. Compiler effects and measurement](chapter-53.json) | 4 | 454 |
| [54. Locality and bounded traversals](chapter-54.json) | 4 | 219 |
| [55. Counters and profiling evidence](chapter-55.json) | 4 | 165 |
| [56. Parallel scaling and work partitioning](chapter-56.json) | 4 | 359 |
| [57. Arithmetic intensity and resource bounds](chapter-57.json) | 4 | 141 |
| [58. Richer queries](chapter-58.json) | 5 | 275 |
| [59. Multiple clients, one safe writer](chapter-59.json) | 5 | 391 |
| [60. Concurrent readers and isolation](chapter-60.json) | 5 | 327 |
| [61. Snapshots and versioned records](chapter-61.json) | 5 | 335 |
| [62. Recovery and maintenance](chapter-62.json) | 5 | 657 |
| [63. Performance and reliability](chapter-63.json) | 5 | 326 |

## Other audited surfaces

- [G4A independent collection transfer](../collection-transfer-design.md): three actual graded TODO exercises across lists, queues and hash tables, literal output/identity and rejection controls; original workshops retained. [Exact predecessor delta](g4a-transfer-delta.json).
- [G4B independent tree/graph transfer](../tree-graph-transfer-design.md): two additional actual graded TODO exercises, full record selection and canonical dependency order under bounded inputs; original workshops retained. [Exact predecessor delta](g4b-transfer-delta.json).
- [Advanced C declarations, representation and interfaces](advanced-c-editorial-decisions.md): chapters 35–37; defined C17 examples, independent outputs, compile-only diagnostics, actual separate objects and library linkage. [Exact E1 delta](curriculum-advanced-c-delta.json).
- [POSIX process lifecycle](os-processes-editorial-decisions.md): chapter 38; actual local process, pipe bytes, child status, controlled failures and explicit runtime boundary. [Exact E2.1 delta](curriculum-os-processes-delta.json).
- [POSIX mapped files](os-mapping-editorial-decisions.md): chapter 40; bounded shared and private mapping, independent file bytes and synchronization scope. [Exact E2.3 delta](curriculum-os-mapping-delta.json).
- [POSIX descriptor I/O](os-fd-io-editorial-decisions.md): chapter 39; actual bounded pipe, short reads and explicit partial/error write adapter. [Exact E2.2 delta](curriculum-os-fd-io-delta.json).
- [Dedicated SIMD foundations](../simd-foundations-coverage.md): current chapters 42–45, with separate literal C oracle, actual compiler invocations, modeled traces and transfer checks.
- [SIMD applications](../simd-applications-coverage.md): current chapters 46–48, copied columns, independent masks/gather and guarded native dispatch with forced portable fallback.
- [Performance counters, scaling and intensity](performance-d2-editorial-decisions.md): current chapters 52–54; independent actual portable C and POSIX worker checks, labeled resource models and opt-in native capability/clock probes. [Exact D2 delta](curriculum-performance-d2-delta.json).
- [Performance methods, compiler evidence and locality](performance-d1-editorial-decisions.md): current chapters 49–51, exact independent native and browser outputs, emitted compiler listings, counted traversals and optional host-only monotonic-clock trials. [Exact curriculum delta](curriculum-performance-delta.json).
- [Machine execution path](architecture-pilot.json): 37677 current items across 37 route scopes, including separate dynamic embedded states and restored feedback. See [machine coverage](../architecture-coverage.md).
- [Manual and reference navigation](shared-manual-navigation.json): 6762 current items across 187 route/state scopes, including the Man (3) header link, 96 manual entries and authored surrounding guidance. Licensed imported manual bodies are preserved and checked by provenance, not rewritten. See [contextual editorial decisions](manual-editorial-decisions.md); the mechanically reconciled field count is not a count of independently reviewed sentences.

- [Landing and part hubs](shared-course-hubs.json): 2871 current fields across 24 canonical/legacy route and README scopes; actual progress states, inherited links and labels. See [contextual decisions](course-hubs-editorial-decisions.md).

- [Setup and Linux guide](shared-setup.json): 161 current fields across setup, guide, README and actual runtime command sources. See [contextual decisions and live evidence](setup-editorial-decisions.md).

- [Browser Linux source editor](shared-linux-source.json): 7172 current fields across actual launch commands, source selection, markup, browser storage, import, reset and focus states. See [contextual decisions](linux-source-editorial-decisions.md). Terminal/archive and app-status controls remain separate.

- [Command workspace](shared-workspace.json): 350 current fields across actual route labels, authored runtime templates, deterministic handler/storage fixtures and exported bytes. See [contextual decisions](workspace-editorial-decisions.md).

- [Course navigation and breadcrumbs](shared-navigation.json): 24182 current fields across 767 route/state scopes, including the inactive fallback drawer, actual independent lesson/practice marks and bounded concept search in the owner index. See [contextual decisions](navigation-editorial-decisions.md).

- [TinyDB capstone / checkpoints 1–9](tinydb-capstone.json): 5128 current fields across the actual capstone route, Part 5/6 project entries, editable table/query/persistence/pager/index/planner/recovery/app/column starters, callers, references and source guides/runner. See [contextual decisions](tinydb-capstone-editorial-decisions.md).

- [Optional ThreadSanitizer reading](shared-tsan.json): 112 current fields across the actual optional route, prediction and linked synchronized fixture/guide; see [contextual decisions](tsan-editorial-decisions.md).

These counts are separate from the chapter totals because the same reading content or control can appear in more than one surface.

## Remaining epic scope

- Reconcile Browser Linux (terminal and work archive controls), and shared runtime header controls, dialogs, errors, status, offline and recovery controls. Chapter-specific coverage of a control does not certify every shared runtime state.
- Extend remaining independent transfer exercises and novice walkthroughs; local concept discovery and optional prerequisite links are audited in the existing owner contents index. Physical mobile/tablet UX and educational effectiveness remain unverified.
- Complete advanced C/OS and the remaining continuous learner-owned TinyDB milestones beyond checkpoint 9 (copied columns) described in [#13](https://github.com/snowch/c-foundry/issues/13). Chapter-audit completion is not architecture or epic completion.

Regenerate after an intentional reviewed change with `node tools/report_course_audit.cjs --write`; the ordinary check verifies this document against the pinned current data.
