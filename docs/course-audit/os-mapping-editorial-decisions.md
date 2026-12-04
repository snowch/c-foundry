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
