# E2.1 — POSIX processes, pipes and child status

Refs #13; accepted predecessor 8a4e1327a6dd08df9c7368dd08609702f04b62c8.
This bounded chapter starts Part 8, before threads. Existing authored route IDs
and native examples remain intact; the downstream chapter ordinals and native
reading mirrors are regenerated, and the exact predecessor-to-current delta
preserves prior historical inventories.

- Reading 1 distinguishes a process from an executable and ordinary separate
  state from kernel-managed pipe communication. The independent native checker
  compares exact parent value, four message bytes and collected status for both
  unchanged and edited source. EOF before four bytes is rejected. The bounded
  program closes unused descriptors and waits for its own child.
- Reading 2 uses a fixed self-exec argument; no shell or external target.
  Successful replacement is not a returning call. The checker compiles and
  runs an actual directory-as-executable failure and requires normal child
  collection, status 127 and parent failure. Controlled fork failure exercises
  both parent failure branches without requiring OS resource exhaustion.
- Both examples explicitly require POSIX; ISO C inline execution is not offered.
  Browser Linux is an actual emulated Linux environment, not physical timing
  evidence or a universal platform contract. The browser exercise tests
  source/command parity, transfer separate from completion, responsive table,
  wrong-answer handling and current-version offline navigation; actual
  execution is checked in separate native and guest journeys.
- Remaining E2 chapters (descriptor I/O, mapping and events) are not accepted
  here. Neither #13 nor #104 is closed by this chapter.
