# E2.3 — mapped files, visibility and synchronization

Refs #13; accepted predecessor 4cdb22a8dff2dfbeb6038e876a340df4cb87fa7b.
The complete new chapter follows the accepted descriptor I/O chapter.
Downstream ordinals and generated reading mirrors are reconciled with the
historical ledgers rather than replacing prior rationale.

- Actual local temporary file, explicit size and index checks, successful
  shared mapping, checked synchronization and unmapping, independent
  descriptor readback. Reject zero length, end index, oversized backing
  range, invalid descriptor, unaligned mapping offset and invalid sync flags.
- Actual private writable mapping, copied live view and independent
  file read. Edit the character and distinguish private versus shared
  readback with a safe changed mapping mode.
- No deliberate fault, external file access, crash or physical-device claim.
  POSIX-only local/native or Browser Linux; no inline ISO C execution.
- Responsive contract table, independent understanding checks and practice,
  actual native mirror, current-version offline route. Remaining IPC,
  readiness and local networking are subsequent scope.

## Independent review corrections

- The former practice edit-then-check sequence incorrectly used the
  pristine mutation audit on edited source: independently reproduced the
  failure after the documented X-to-Y changes. The learner command now
  explicitly uses --learner-edited, compares independent literal output
  from copies of both current files, and never restores or rewrites them.
  A disposable copy of the actual workspace runs that CLI with both edits
  and a wrong-but-in-bounds Z result; byte preservation is checked for
  success and failure. Keep the original maintainer audit separate.
- Replace generic C references with actual bundled mmap(2)/munmap
  documentation and fsync(2), plus an offline authored msync contract
  with optional POSIX online reference. Do not claim a bundled msync page.
  Native reading mirrors and both chapter and shared audit ledgers agree.
