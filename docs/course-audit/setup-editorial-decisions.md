# Setup and Browser Linux guide: contextual decisions (#13)

Baseline: `88964e850be6bf096f764e3b430441177efa9aed` (shared course hubs, corrected review head). This workstream covers the real `#/setup` route, linked guide, README offline guidance and exact runtime backup commands; the full Linux route controls, workspace, shared status/recovery dialogs and other shared surfaces are separate workstreams. The inventory contains text nodes, link targets, headings, guide paragraphs and individual command lines; it is not a count of separately reviewed sentences.

| Surface | Decision |
|---|---|
| Browser environment | Start with inline C, not a guest or installation. Explain local WebAssembly compilation and run-local files. The full guest runs native Linux tools inside an emulator, not physical x86 hardware. |
| Workspace and files | Distinguish browser-saved lesson drafts, reading marks, workspace files, and temporary guest files. Single-file lessons can use Open in command workspace; multiple sources can be explicitly exported/imported. Browser storage availability matters. |
| Linux instructions | Follow the actual lesson command launcher and wait for readiness. Name installed GCC, Clang, GDB, Make, Python, nano, 32-bit guest pointers and 1 GiB guest RAM. State explicit editor-to-guest transfer and preserve files edited in the guest. |
| Offline setup | Correct the previous missing first-download guidance. Describe Save offline copy and the actual readiness message. The complete manifests include the self-hosted guest runtime, while external references still need a connection. Large downloads require sufficient storage; repair/save is an actual recovery action, not a backup guarantee. The optional source archive alone is not the runtime. |
| Backup | Name actual Export work archive and Restore a downloaded work backup controls; match the guide’s commands exactly to the runtime. Restore into a fresh guest, not over learner-edited files. A renamed browser download can upload successfully to the wrong path; the actual fixed command requires c-foundry-work.tar.gz. Make a separate exact-name copy, check the 32 MiB per-file limit, inspect actual restore output and verify intended files, preserve original/backup and export separate critical files when oversized. |
| Manuals | Correct the obsolete guide claim that no man pages are installed. Link section 3, distinguish selected bundled pages from all host pages and explain actual pager exit. |
| Projects/tooling/provenance | Keep bounded TinyDB and starter failure distinctions. Optional TSan is not required; no hardware performance or durability claim. Keep the provenance and source-archive distinction intact. |

## Actual verification

- Deployed main `427ced39a9110f918dda7d3d84f24143b620c326` [required CI and deployment](https://github.com/snowch/c-foundry/actions/runs/46227092096) succeeded. The test-and-package job logged actual included printf/fgets manual and interactive pager checks, and “PASS c genuine archive export, fresh guest upload and restored work with the network disabled.”
- Fresh isolated Chromium session against the actual public course on 2026-11-29 UTC: immutable release `8463369455d70ceee33f84e0bfea16312cee15a9432fc76ade8cc09ac83c63fa`. Chose App status → Save offline copy, saw “Up to date. Downloaded and ready to use offline.”, disabled the network, reloaded, opened Browser Linux and started a fresh guest. Actual GCC `make example EXAMPLE=threads-1` reported `PASS Concurrency versus parallelism` followed by a separate successful command marker. This tested the live current release, not yet the proposed setup copy; no existing learner session was used. Repeat independently with `node tests/live-offline-smoke.cjs` (optional live network test, not required CI).
- Local route test uses the actual built app and four viewport widths/two themes; checks linked routes, status/action and guest controls without silently starting a runtime, and offline reading/manual routes and intact drafts. The existing required full guest test separately covers actual runtime, editable sources and offline archive restoration. Physical mobile devices and educational effectiveness remain unverified.

The required guest regression now attempts an oversized upload (one byte above 32 MiB), uploads a renamed archive in a fresh guest, verifies the actual fixed-name restore fails, and then uploads the intended archive under the required exact name and checks recovered work. This verifies the documented recovery boundary; this workstream does not change guest restore selection or archive naming semantics.

Independent reviewer reproduction on the prior exact #64 runtime: a fresh
guest accepted renamed `c-foundry-work (1).tar.gz` but the exact required
path was missing. Restore emitted a tar missing-file error and the retained
learner marker was absent. Uploading the same bytes as
`c-foundry-work.tar.gz`, then restoring, recovered the exact marker and
exited 0. The actual upload control also rejected 32 MiB + one byte with
“Choose a file no larger than 32 MB.” The limit is 32 MiB as implemented.
See the [numbered review finding](https://github.com/snowch/c-foundry/pull/64#issuecomment-7251723833).

The first complete local guest regression exposed a repeated-upload race: the
old identical success status could satisfy the second upload wait before its
copy completed. A focused real guest re-run with the same exported edited
counter archive waited for the file input to clear and proved the exact
nonempty guest path before restoring; it recovered the edited counter and
printed “C self-hosted source!”. The narrow runtime correction now publishes
“Uploading files to Linux…” synchronously, temporarily disables the upload
input during each transfer, and resets/enables it afterward. The actual
guest regression observes fresh pending/completion/error statuses for every
upload, verifies the exact archive exists inside the guest, then restores and
runs the previously edited program. Learner instructions additionally check
the exact path at the terminal prompt before restoring. No automatic archive
selection or unlimited recovery is introduced.

The Browser Linux upload now waits for the guest copy to exit before
confirming the destination. The picker stays disabled during startup and
transfers. A failed copy into an occupied destination preserves the old
contents, and the batch status names files already transferred before
reporting a later failure. The regression checks binary bytes, repeat
selection of the same filename, and partial batch outcomes.

The guest handles uploads through its mounted file share. A foreground
program keeps its standard input, and a partially typed shell line stays
available to submit. A delayed response keeps the picker disabled until
the matching transfer reports its outcome. Stopping Linux cancels the
session, so export work you want to keep before stopping it.
