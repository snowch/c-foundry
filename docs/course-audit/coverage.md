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
| 7. Writing portable C | 4 | 27 | 36 | 2784 |
| 8. Concurrency in C | 4 | 14 | 22 | 1528 |
| 9. SIMD programming in C | 7 | 15 | 29 | 1108 |
| 10. Performance engineering | 6 | 13 | 25 | 1533 |
| 11. Advanced TinyDB | 6 | 18 | 30 | 2311 |
| **Total** | **57** | **255** | **379** | **23247** |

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
| [33. Portable files, text, and platform interfaces](chapter-33.json) | 11 | 847 |
| [34. TinyDB portability audit](chapter-34.json) | 7 | 775 |
| [35. Threads, lifetimes, and shared state](chapter-35.json) | 5 | 259 |
| [36. Locks and coordination](chapter-36.json) | 5 | 376 |
| [37. Atomics and the C memory model](chapter-37.json) | 6 | 317 |
| [38. Build a concurrent storage service](chapter-38.json) | 6 | 576 |
| [39. SIMD lanes and arithmetic](chapter-39.json) | 4 | 211 |
| [40. Compiler vectorization evidence](chapter-40.json) | 4 | 138 |
| [41. Memory bounds, alignment and masks](chapter-41.json) | 4 | 164 |
| [42. Reductions and numeric order](chapter-42.json) | 4 | 114 |
| [43. Data layout and blocks](chapter-43.json) | 4 | 122 |
| [44. Selection, gather and reduction](chapter-44.json) | 4 | 171 |
| [45. Target-specific SIMD and dispatch](chapter-45.json) | 5 | 188 |
| [46. Performance experiments and correctness](chapter-46.json) | 5 | 195 |
| [47. Compiler effects and measurement](chapter-47.json) | 4 | 454 |
| [48. Locality and bounded traversals](chapter-48.json) | 4 | 219 |
| [49. Counters and profiling evidence](chapter-49.json) | 4 | 165 |
| [50. Parallel scaling and work partitioning](chapter-50.json) | 4 | 359 |
| [51. Arithmetic intensity and resource bounds](chapter-51.json) | 4 | 141 |
| [52. Richer queries](chapter-52.json) | 5 | 275 |
| [53. Multiple clients, one safe writer](chapter-53.json) | 5 | 391 |
| [54. Concurrent readers and isolation](chapter-54.json) | 5 | 327 |
| [55. Snapshots and versioned records](chapter-55.json) | 5 | 335 |
| [56. Recovery and maintenance](chapter-56.json) | 5 | 657 |
| [57. Performance and reliability](chapter-57.json) | 5 | 326 |

## Other audited surfaces

- [Dedicated SIMD foundations](../simd-foundations-coverage.md): chapters 39–42, with separate literal C oracle, actual compiler invocations, modeled traces and transfer checks.
- [SIMD applications](../simd-applications-coverage.md): chapters 43–45, copied columns, independent masks/gather and guarded native dispatch with forced portable fallback.
- [Performance counters, scaling and intensity](performance-d2-editorial-decisions.md): chapters 49–51; independent actual portable C and POSIX worker checks, labeled resource models and opt-in native capability/clock probes. [Exact D2 delta](curriculum-performance-d2-delta.json).
- [Performance methods, compiler evidence and locality](performance-d1-editorial-decisions.md): chapters 46–48, exact independent native and browser outputs, emitted compiler listings, counted traversals and optional host-only monotonic-clock trials. [Exact curriculum delta](curriculum-performance-delta.json).
- [Machine execution path](architecture-pilot.json): 37677 current items across 37 route scopes, including separate dynamic embedded states and restored feedback. See [machine coverage](../architecture-coverage.md).
- [Manual and reference navigation](shared-manual-navigation.json): 6530 current items across 185 route/state scopes, including the Man (3) header link, 96 manual entries and authored surrounding guidance. Licensed imported manual bodies are preserved and checked by provenance, not rewritten. See [contextual editorial decisions](manual-editorial-decisions.md); the mechanically reconciled field count is not a count of independently reviewed sentences.

- [Landing and part hubs](shared-course-hubs.json): 2726 current fields across 24 canonical/legacy route and README scopes; actual progress states, inherited links and labels. See [contextual decisions](course-hubs-editorial-decisions.md).

- [Setup and Linux guide](shared-setup.json): 161 current fields across setup, guide, README and actual runtime command sources. See [contextual decisions and live evidence](setup-editorial-decisions.md).

- [Browser Linux source editor](shared-linux-source.json): 6809 current fields across actual launch commands, source selection, markup, browser storage, import, reset and focus states. See [contextual decisions](linux-source-editorial-decisions.md). Terminal/archive and app-status controls remain separate.

- [Command workspace](shared-workspace.json): 350 current fields across actual route labels, authored runtime templates, deterministic handler/storage fixtures and exported bytes. See [contextual decisions](workspace-editorial-decisions.md).

- [Course navigation and breadcrumbs](shared-navigation.json): 21964 current fields across 710 route/state scopes, including the inactive fallback drawer and actual lesson/practice marks. See [contextual decisions](navigation-editorial-decisions.md).

- [TinyDB capstone / checkpoints 1–9](tinydb-capstone.json): 4770 current fields across the actual capstone route, Part 5/6 project entries, editable table/query/persistence/pager/index/planner/recovery/app/column starters, callers, references and source guides/runner. See [contextual decisions](tinydb-capstone-editorial-decisions.md).

- [Optional ThreadSanitizer reading](shared-tsan.json): 112 current fields across the actual optional route, prediction and linked synchronized fixture/guide; see [contextual decisions](tsan-editorial-decisions.md).

These counts are separate from the chapter totals because the same reading content or control can appear in more than one surface.

## Remaining epic scope

- Reconcile Browser Linux (terminal and work archive controls), and shared runtime header controls, dialogs, errors, status, offline and recovery controls. Chapter-specific coverage of a control does not certify every shared runtime state.
- Extend independent transfer exercises, useful prerequisite/search paths and novice walkthroughs. Physical mobile/tablet UX and educational effectiveness remain unverified.
- Complete advanced C/OS and the remaining continuous learner-owned TinyDB milestones beyond checkpoint 9 (copied columns) described in [#13](https://github.com/snowch/c-foundry/issues/13). Chapter-audit completion is not architecture or epic completion.

Regenerate after an intentional reviewed change with `node tools/report_course_audit.cjs --write`; the ordinary check verifies this document against the pinned current data.
