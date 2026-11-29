# Optional ThreadSanitizer reading — contextual decisions (#13)

The stable `#/tools/threadsanitizer` route is a reading, not a required exercise
or completion mark. It explains the precise C17 race condition and the
limits of a dynamic detector. The existing C17/POSIX synchronized example at
`#/chapter/threads/3` is deliberately race-free at its individual shared
accesses, yet can lose an application update. The barrier makes both split
snapshots precede either write; the mutex orders each shared access. The
whole-operation lock preserves the increment invariant. Do not remove
locks or infer an ordinary C data race from the smaller result.

The original and edited +2 outputs are actual independent contract checks.
A nested native disclosure lets learners predict before seeing the answer.
This is optional knowledge transfer, not a grade or mastery measurement.

The optional detector command now refers to the real existing synchronized
source rather than an unspecified placeholder. It builds a separate
executable in .build. A supported native compiler/runtime may execute it
without a race report even while the split result violates the invariant.
A compiler or runtime failure before execution is not evidence about
the program's correctness. The current prepared guest lacks a working
TSan runtime; no additional installation or sanitizer run is required for
the browser course. The existing developer make tsan target and online
documentation remain optional. Native results are toolchain-specific,
not a claim of availability on every platform, all schedules or deadlock,
isolation or durability correctness.

The ledger reconciles actual rendered text, links, controls, disclosure
states, command lines and the existing mirrored C fixture/guide. Browser
checks exercise the real route and its links, fresh context only, responsive
keyboard/touch and offline draft/mark preservation. No physical-device,
novice, complete concurrency or shared-runtime audit claim.
