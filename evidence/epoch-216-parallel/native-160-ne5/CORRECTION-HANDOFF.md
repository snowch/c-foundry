# NE5 follow-up: both pre-UI findings addressed, independent correction review pending

Exact successor `e232c8311fd0b5ba201529dfdb89d7b1fcce79ed`, sole parent
`10956f563d59efbb860492f40d273eb77f53a97b`, tree
`bf9b3017be645b56a835f7f30103aa8368af3674`; original parent b699ed.
Small incremental `ne5-correction.bundle` and `CORRECTION-MANIFEST.json`
in this directory. Requires the original NE5 preparation commit; original
bundle and manifest remain intact. Four modifications to new NE5 files only;
no shared runtime/editor/worker/registry, accepted sources or existing
tests, original literal fixture, accepted archive or remote changes.

1. Result presentation now fails closed unless both truncation flags, timeout
   and cancellation are exact boolean false. Missing, null, numeric
   zero/one, string false, empty string, arrays, objects, undefined and true
   are rejected independently for all four metadata flags. Successful status,
   complete stdout shape and empty stderr remain required. The actual
   wrong arithmetic value still appears in the summary as an observation,
   not a PASS badge. Fixed host capture drains complete stdout and stderr
   and records explicit false truncation flags, explicit timeout status,
   and cancellation false, on *both build and run* receipts; timed-out
   execution would remain marked separately. Node checks all 20 actual
   builds and 47 actual variant runs for explicit complete metadata.
   Primary UI must preserve actual stage metadata and show incomplete
   output/cap flags visibly; no renderer is integrated here.
2. The learner explanation now states the exact real admission conditions:
   under the queue mutex, immediate try returns FULL for an open full queue;
   timed admit may wait while open/full, can admit on space, and returns
   TIMED_OUT if expired and still open/full. Closed rejects new admissions
   while older queued IDs can drain in FIFO order. Free space in an open
   queue can admit immediately despite an expired supplied deadline. The
   actual immediate-expired examples remain distinct from the native-only
   future-deadline observer, and the in-memory replay ledger is not durable
   or a response-delivery assurance.

Re-ran the exact original seven real starter/current pairs three times each,
all auxiliary and failure variants, actual wrong-target queue header (4
slots), three native counterpart-only regressions, actual accepted
coordination and admission default observers including 50+50 waits per
capacity and injected error paths. GCC14.2.0 x86_64 strict actual compilation
and runs all passed; Clang unavailable, no substitute. Real header dependency
proof retained. Node checks passed against literal expectations, malformed
and absent completeness flags, known successful/failed actual receipt
metadata. The incremental bundle was imported locally into the prior exact
object-backed verification repository, the successor exported and both tests
rerun successfully; restored raw logs/receipts and hashes in correction
manifest. Existing inherited deep alternate warnings did not prevent exact
local object transfer. No remote action, no guest/browser/primary UI or
physical timing claim, no self approval. Retain prior learner handoff and
future integration gates; request independent correction review.
