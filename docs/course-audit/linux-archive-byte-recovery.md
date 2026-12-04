# G1 — current-version archive bytes and explicit restore (bounded slice)

Refs #13; accepted base c3cf9306f5efc8ec986157fb3a2e9448b8eca67c.
Scope: actual Browser Linux upload / work archive actions on the current
Linux route. This adds independent acceptance evidence for a narrow
part of G1; it does not claim full terminal/archive/recovery audit.

| Current action | Independent acceptance |
|---|---|
| Upload known binary and edited C | Actual upload status, guest copies into disposable course workspace. Host literals are independent expected byte sequences, including NUL and 0xff. |
| Save work archive | Click the actual archive button; require actual download. Read exactly two named regular-file members on the host without extracting anything. Compare binary and C bytes; wrong-byte negative must fail specifically on assertion. |
| Stop current guest and start fresh guest | No original marker/example or cancelled upload in fresh guest. |
| Upload saved archive, cancel restore | Explicit dismiss on live restore confirmation; independent guest checks prove known fresh scratch bytes unchanged. |
| Confirm restore | Restore only into the disposable same-version fresh guest. Independent SHA-256 oracles verify actual binary and C bytes, not merely UI acknowledgement. |

All existing upload readiness, typed/foreground isolation, delayed/stale
results, pager, offline copy, partial batch and session cancellation
checks remain. The existing cumulative TinyDB fresh offline archive
restore remains mandatory; this test is not a replacement. The archive
fixture is generated inside an isolated browser guest; no actual learner
work is overwritten. All off-project requests are denied; no physical-device claim.

Remaining G1 scope includes robust preflight and truthful outcomes for
invalid/truncated archives, missing file, failed read/download, and a
complete terminal/dialog responsive audit. Those require separate
review of the actual restore contract and shared runtime/audit ownership.
