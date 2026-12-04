# E1 — advanced C declarations, representation and interface composition

Refs #13; accepted predecessor 97fa4cf514cee82fafdee4cd909a79261e8983b8.
Current chapters 35–37 are inserted after the current Part 7 hardening chapter
and before Part 8. Existing authored reading routes, prior sentence decisions,
and actual native examples stay intact; numbered native mirrors and ordinals
are regenerated. The exact predecessor-to-current delta reconciles every
changed field, including numbering and new dynamic transfer states.

| Chapter | Decisions | Independent evidence |
|---|---|---|
| Advanced declarations | Distinguish array of pointers, pointer to row, truthful extent, pointer vs pointee qualifiers; no invalid dereference | Literal original/edit outputs, empty retains result, rejected incompatible and const declarations at compile time |
| Advanced objects | Retain checked allocation, no padding assumptions, explain flexible member, copy and overlap, byte vs logical field equality | Literal byte and encoded values, overflow/empty, controlled allocator failure with unchanged handle |
| Advanced interfaces | Select typed function once, explain macro tokens and variadic promotion, expose opaque typed handle and private definition through separate translation units | Literal original/edit results, compile-only unsupported generic and incomplete type, checked wrapper, object and actual archive/shared links where supported |

No invalid C program is executed as a diagnostic. The library example does not
assert platform-independent symbol ABI or shared-library availability. Optional
native shared-library evidence is distinguished from the browser's single-file
C17 runner and the emulated Linux guest. The independent checker compares
literal outputs rather than accepting the authored expected fixture as an oracle.
The new transfer states record a small question only, not mastery, grade, or
reading completion. Responsive checks use the actual declarator tables and
current offline save, reload, draft export, and storage state.

Prior course audit histories and their accepted baseline ordinals remain
historical evidence; current chapter numbers appear in the regenerated coverage.
