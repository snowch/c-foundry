# Shared lesson draft save/reload boundary

Bounded quality slice of #13; actual accepted base
`5f9d08d770d0bc8d3b2383cd1a84a4f584e79a05`. This is not the
whole App status, offline certificate, or shared-runtime audit.

## Evidence and decisions

| Actual shared surface | Decision and independent check |
| --- | --- |
| Practice `#/lesson/hello`, source editor, Input tab and save status | Reproduced on the accepted app in a disposable Chromium profile: deny the persistent write, enter source A and input A (tab fallback); recover persistent writes but deny session clearing; enter distinct source B and input B. The old status says “Saved in this browser.” The old restart guard returns successfully; ordinary reload shows A and input A. In fact a subsequent save can merge the stale fallback over B before reload. |
| Persistence / effective startup state | Read persistent state before overwriting, reconcile this tab's changes with the actual latest durable state using a recorded base, confirm the written copy and effective startup state. A current tab fallback retains the durable base it diverged from. If session clearing fails, refresh and verify the session draft; report tab-only status until it can be promoted. If neither safe path succeeds, report the existing export warning rather than saved. Do not advance the merge baseline on failure. |
| Managed restart | Use the actual reading-state adapter; require the same precedence as startup rather than accepting a matching value in either store. A blocked save cannot write the transient view snapshot or permit restart. Repeated blocked attempts preserve the current editor and input; later successful retry and ordinary same-version reload must restore both independently of the transient snapshot. |
| Independent reading and another tab | In each controlled condition a second real tab changes a separate reading's source while the first tab uses session-only storage. On recovery both edits and the separate completion mark survive. If persistent reads fail, do not overwrite the unreadable durable store. |
| Recovery feedback and export | Existing visible status, alert/status semantics and Editor tools remain. Check phone and tablet viewports; keyboard-open Editor tools and download current `main.c` while blocked; compare the actual downloaded bytes with the current draft. No learner data used. |

The focused browser test `tests/app-draft-recovery-browser.cjs` runs inside
the existing required shared-browser suite and can be run separately against
the actual built current site. Cases: failed session clear with session write
available, failed session clear and session write, both stores' writes
blocked, and persistent read unavailable. It exercises current-version save,
restart refusal/allow, retry, ordinary reload and noninterference across
tabs. Existing shared browser tests exercise current-version offline copy,
repair, actual compiler, runtime error dialog and restart guards. Neither
physical devices nor a production multiwriter transaction system are claimed.

Remaining #13 shared-runtime audit: App status/offline verification and all
remaining dynamic feedback states, separate Linux terminal/archive and
guest recovery states, and their full text/label inventories. The existing
coverage inventory is intentionally not asserted complete.

## Independent startup-read finding and correction

Independent review of `b63c8a00270536d89d3bee19f061599c3a6e13b6`
identified a distinct path: route initialization automatically calls save even
before an edit. Actual Chromium reproduction on that head used durable A,
session-only B and a reload init script failing only the session draft getter.
The raw record originally contained B/input B; initialization replaced it with
A/input A while reporting storage unavailable. No learner data was used.

The actual app now retains session-read status, distinguishes inaccessible
from absent, and refuses all app-draft store writes during an unresolved
startup. A startup with unknown session contents remains blocked even after
reads recover: the user must export newly edited sources and copy any new
input before expressly reloading with access restored. This avoids choosing
between unknown saved B and edits made against the displayed durable A.
Managed restart is vetoed and does not create a reading snapshot. The
session and durable raw records remain byte-identical across initialization,
route changes, repeated restart attempts and new edits.

New authored feedback, verified in the visible existing status region:

- Startup: “The saved tab draft could not be read at startup. Changes are not
  being saved. Export new sources and copy any new input, then reload when
  browser storage is available.”
- Read failure after successful initialization: “The saved tab draft could not
  be read. Changes are not being saved. Restore browser storage access, then
  edit again to retry. Export sources and copy input before leaving.”
- Managed restart retains its failure prefix and includes the startup
  recovery guidance when that specific condition blocks the save.

The new current-version browser regression creates both A and B through the
actual source/Input controls. It verifies raw storage by the original getter,
including zero app-key mutations before any learner edit (the former-head
negative control), a second real tab's independent durable change, visible
warning and keyboard export of new C, and ordinary explicit reload without a
transient snapshot restoring B/input B and the independent reading/completion.
A separate in-place test checks both a read failure before save and a read
failure immediately after a successful durable write; neither may clear or
replace the unreadable session record. After reads recover, retry preserves
the newer current source and input through ordinary reload.
