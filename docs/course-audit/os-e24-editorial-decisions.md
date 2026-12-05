# E2.4 — readiness, signals, local streams and bounded framing

Refs #13. Reconciled against provisional #148 CI predecessor
`5d2fc12aa2cf17e93b847d7b273aaa157cd5609f`, retaining actual accepted #147 squash
`d511ae219f9eacf96932846452ba4c89f03168d3`, #139 OS mapping, #146 searchable
course index, #144 Code panel and #145 Offline correction. The provisional
#148 predecessor is not accepted main; re-anchor to its actual squash before
publication. The combined E2.4 and E3 candidate remains local and unpublished.


## Sequence and decisions

- Chapter 41 follows actual descriptor byte I/O and file mapping. Observe a
  live empty pipe with poll timeout zero, read known local bytes, drain after
  writer close, then establish EOF using read. Observe required event bits,
  not an asserted full event mask. Preserve flags when making a pipe reader
  nonblocking; distinguish EAGAIN/EWOULDBLOCK and zero. A separate finite
  event fixture tests retained offset, timeout, error and exhausted retries.
- Install a self-directed POSIX sigaction handler that only assigns a
  volatile sig_atomic_t flag; save and restore mask and disposition. The
  documented SA_RESTART edit records only the requested policy, not actual
  interruption or scheduling evidence.
- Chapter 42 starts with the same bounded one-byte length protocol throughout:
  1–16 bytes, maximum two completed frames per decoder. Zero, overlength,
  excess frames and truncated EOF reject without replacing earlier data.
  An independent caller sweeps split locations and binary payloads, tests
  valid lengths 1–16, invalid lengths, copied ownership and terminal failure.
- The second reading applies exactly the same decoder to actual local
  AF_UNIX SOCK_STREAM socketpair endpoints. Small read requests intentionally
  do not assert exact chunk sizes. Directional SHUT_WR leaves reception
  available; verify request EOF, reply byte, reply EOF and EPIPE with a
  temporary explicit SIGPIPE policy. No listener, external address, service,
  concurrency timing or remote target is involved.
- The final reading composes bounded real poll/read/write on a local
  socketpair and a controlled adapter that produces partial timeout, error,
  early EOF and exhaustion. Only publish after validation and successful
  cleanup. Independent wrappers observe acquired descriptor identities and
  confirm EBADF after release; acquisition failure must not close anything
  and a modeled cleanup error may not publish changed data. No timing promise,
  no power-loss or networking performance claim.
- Both practices edit every source in their chapter and compare independently
  written literal outputs. The learner command compiles copies without
  modifying source. A separate maintainer audit deliberately uses pristine
  originals and rejects safe wrong-result mutations; it is not the learner
  command. The inline ISO C decoder has a separate saved editor draft; the
  OS examples use explicitly selected Browser Linux files. The practice tells
  learners to transfer all edits before running the checker.
- Five offline authored POSIX contracts supplement the existing course;
  they are not claimed to be bundled manual pages. Optional links identify
  the relevant POSIX functions. Six accessible HTML state tables (not
  Mermaid) carry the actual state transitions and transfer tasks; predictions,
  transfer status and explicit completion remain distinct.

Native/guest/compiler/browser evidence must be recorded at the exact
integrated head. Local responsive viewport emulation is not physical mobile
testing. The independent review and cumulative restored nine-module guest
contracts remain required; authored coverage is not acceptance or epic closure.

The signal walkthrough explicitly distinguishes the raw sig_atomic_t flag
(0 before raise, 1 afterward) from the printed Boolean before=1 check.
The native mirror generator gives all six new example READMEs one final
newline while preserving existing historical mirror formatting.
