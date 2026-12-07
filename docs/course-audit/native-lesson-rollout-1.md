# #160 worked-example rollout 1: mapping, threads, coordination

This tranche extends the corrected three-pilot editor-first contract to **eight explicitly selected lessons**, bringing the enabled worked lessons to 11 of the owner's 59. The remaining 48 worked lessons and both optional GDB workshops are not migrated here. This does not include 72.2 retained-file or 47.1 compiler-choice functionality.

## Current lesson contracts

| Lesson | Exact editable source and change | Actual starter → edited program observation |
| --- | --- | --- |
| 40.1 | os-mapping-1/main.c: character X → Y in edit(fd, length, 1, 'X') | file bytes AXCD → AYCD, zero/end/oversize rejection and sync flags remain 1 |
| 40.2 | os-mapping-2/main.c: view[1] byte X → Y | mapped bytes AXCD → AYCD, separately read file bytes ABCD in both runs |
| 44.1 | threads-1/main.c: Job initializer i + 1 → i + 2 | 4 joins, inputs 1,2,3,4 → 2,3,4,5; results 2,4,6,8 → 4,6,8,10; sum 20 → 28, print order fixed by join loop |
| 44.2 | threads-2/main.c: job input 21 → 12 | actual input/result 21/42 → 12/24; join retained |
| 44.3 | threads-3/main.c: increment 1 → 2 | **both** synchronized read/write strategies measured in every run: separate 1 → 2, whole 2 → 4, expected 2 → 4; neither is a C data race |
| 45.1 | coordination-1/main.c: payload 21 → 12 | wait entered 1 both, result 42 → 24; predicate and synchronization retained |
| 45.2 | **coordination-2/queue.h**: WORK_CAP 4 → 3 (also 1) | capacity changes; received 8, ordered IDs 1–8, FIFO flag 1, sum 36 and shutdown flags 1 unchanged; 0 produces actual compile-time positive-capacity diagnostic |
| 45.3 | coordination-3/main.c: WORKERS 2 → 3 | completed 2 → 3; acquisition/release order unchanged; opposite ordering remains a non-executed explanatory model |

The selected expression and instruction appear in the actual source editor without requiring the learner to open a terminal or type a command. The starter and current draft results are actual private native executions. The raw output, stderr and exit status remain inspectable; summaries are parsed from actual output only and fall back to raw streams if the output has no recognized structure. The OS mapping examples use temporary unlinked files and print actual bytes observed through their real read/mapping operations. They do not leave a named artifact to retain; no simulated View files action is added.

## Header ownership and build boundary

Version 3 of the same guest exchange now explicitly carries the chosen source filename. The terminal and guest each independently enforce the route/filename allowlist; all prior three routes continue to use main.c. For 45.2 only queue.h is the editable lesson file, shared with the existing path-keyed Browser Linux source editor, downloader and session-only/restart-veto behavior. The guest applies the draft only to the corresponding header of its isolated shipped native tree. It compiles **all** actual translation units from the existing example test manifest (main.c and queue.c, with the original pthread flags and changed header). Starter mode uses the original header, not the current draft. Other private source files remain shipped originals, and the mutable guest project and archive are not rewritten. To develop multiple source/header files, keep using the existing project workspace and work-archive flow. A lesson source download is an exact individual draft, not a project backup or a retained execution artifact.

The earlier bounded continuous output capture, process group cleanup, finite exchange cancellation/reconciliation and parent watchdog remain in use; the v3 ready marker prevents silently using an older guest worker. Existing three pilot and P0 controls remain unchanged; the new header-specific controlled states separately prove exact source/request identity, cancellation and retry retention. No actual successful guest result is simulated.

## Qualification

- `python3 tests/native-rollout-worker.py`: actual host GCC builds/runs all eight starter/edited pairs through the same real worker exchange handler; additional actual capacity-one, capacity-zero compiler failure, wrong-file and traversal rejection, immutable original C/h file bytes.
- `node tests/native-rollout-summary.cjs`: calls that actual host checker, parses its actual receipts using the current authored summary function and independently checks exact terminal route/file map and fallback on unrecognized output. This is host-native evidence, not emulated Linux guest execution.
- `node tests/native-rollout-browser.cjs`: actual browser editor opening the intended file/value, 320/390/768/1024 widths, keyboard traversal, exact downloads, shared Browser Linux source ownership and all eight source drafts recovered from verified saved offline course while origin unavailable. The header does not overwrite main.c; the exact route inventory is 11, with no unintended enrollment. Browser focus tests are not physical device/IME/AT qualification.
- `node tests/native-rollout-guest.cjs`: requires a full exact generated site and real guest. Runs all eight starter/edited pairs at phone/tablet widths, actual raw streams/exit status, header capacity-one, actual capacity-zero build diagnostic followed by repair, and independent mutable guest source byte verification after measured in-lesson flows. `--offline` repeats all eight pairs in a fresh verified full offline guest against refused origin. These full guest checks remain mandatory before eligibility for acceptance; host/source-only checks do not substitute.

Prior three-pilot guest evidence belongs to its exact earlier candidate, not to this new v3 release. Rerun its prior guest gates against this exact successor together with the new rollout gates. Before broad publication, also qualify actual phone/tablet software keyboard and assistive technology behavior, full mutable work backup/restore with retained work, and any later route-specific artifacts. Keep course navigation and all independent project checks reachable.
