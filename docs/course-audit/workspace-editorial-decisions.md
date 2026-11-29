# Command workspace contextual review (#13)

Immediate audit baseline: `502fbefcd1a65d5ab667f509de033694d62d37ab` (function-call
slice). Scope covers the actual command workspace route, authored command model
and worker messages, storage/confirmation states, and retained file bytes. It
does not claim arbitrary learner programs or output are authored or reviewed.

| Context | Decision |
|---|---|
| Beginner path | Preserve original hello.c compile and invocation, but distinguish a reopened or edited file from the original expected output. Name the actual C17/Wasm environment, restricted command grammar and native Linux alternative. |
| Standard input and TinyDB | A standalone C command uses preloaded standard input; the interactive TinyDB session sends one statement at a time. Name the actual dynamic command label for keyboard/screen-reader users. Successful database mutations update the accepted session file; persistence is reported separately. |
| Storage and edits | Review actual browser IndexedDB and session-only fallback, quota failure, cross-tab revision conflict, and reload confirmation. A dirty text editor previously downloaded the earlier accepted file, not the displayed edits. Download now exports exactly current unsaved text without saving it; a reload still deliberately restores accepted files. A save failure/conflict reports that changes are retained only in this session and can be downloaded. |
| Result and cancellation | Build/run stages, exit status and command errors are distinct. If validation rejects a completed worker's new file list, report failure and retain earlier accepted files, not a successful result. Stopping/timeout and normal nonzero exits have different file semantics. |
| Limits | Use MiB/KiB for actual binary file limits. Command/stdin/output limits are JavaScript text code units, not UTF-8 bytes; ASCII counts one. Preserve normal command/file validation and exact supported grammar. |
| Evidence | Raw route labels and authored source templates are reconciled with deterministic actual-handler UI/storage states (scripted worker responses are fixtures, not native runs), original/current metadata and mutation regressions. The separately executed real Chromium/compiler test covers actual original/edited C, exact dirty download, conflict recovery, actual TinyDB prompt and stored files after offline reload. Existing real compiler suite covers multiple sources, arguments, stdin, files, nonzero exits and TinyDB operations. |

No existing learner profile is used by the tests. Shared header/drawer,
general runtime dialogs, Browser Linux launch/file/terminal states beyond the
already reviewed recovery panel, capstone and optional TSan routes remain
separate. Counts are mechanical fields, not independent sentence-review
counts or proof of learner mastery.

Review correction: the old asynchronous save could report saved after a later editor input. Saving now temporarily disables editing, selection, mutation and commands, keeps Download available, and uses an edit revision plus text/name comparison before clearing dirty. Newer input stays dirty and downloadable even if delivered unexpectedly during the lock. Failure and completion release the controls; restart is guarded during save and while newer edits are unsaved.
