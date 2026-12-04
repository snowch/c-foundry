# E2.2 — descriptor ownership and partial I/O

Refs #13; accepted predecessor 0d1a2417ddcd6b58523ab9d5e9265c7d3fbb472c.
This complete chapter follows the accepted POSIX process lifecycle. Existing
route IDs and C examples remain unchanged; downstream ordinals and native
reading mirrors are regenerated. Preserve prior exact histories.

- Real pipe fixture: bounded four-byte message, at most two bytes per read,
  actual EOF after the frame, short EOF/extra-byte rejection and actual invalid-descriptor
  failure. Distinguish signed byte count from errno and ISO C streams from
  POSIX descriptors; bounded fixture does not promise a kernel split or large
  blocking write semantics. A real one-byte request and wrong-minimum
  predicate are independently checked.
- Finite scripted adapter: explicit EINTR, partial EIO and zero progress, with
  independently observed accepted bytes. It is not an observed OS interrupt.
  Advance only by actual count, retain prior progress on failure and stop on
  zero; safe mutations for wrong offset, interruption, partial offset, false
  success and zero progress reject without relying on an unbounded hang.
- Actual native POSIX and emulated Browser Linux targets; no ISO C inline
  POSIX execution, no durability or physical performance claim. Responsive
  read-contract table and independent transfer separate from completion,
  source/command parity and current offline practice.
- Mapping and events remain subsequent chapters. No closure of #13 or #104.
