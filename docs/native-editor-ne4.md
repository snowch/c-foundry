# Native editor-first NE4: POSIX process, descriptor, readiness and local IPC

**Source preparation only.** Base `b699ed46978451e6c87c44fb29e50ea258e7a06d` (tree `d92b552e7a34d1e367565dc46d3e019e835084b7`). This package prepares 12 existing native-only worked examples for #160. It does not register or activate them, modify the native worker/editor, change a source example, alter an existing checker, claim native guest or browser readiness, or complete a practice/checkpoint.

## Scope and sequence

All paths below are under `native/examples/<example ID>/`, selected file `main.c`. All have one existing declared manifest case. Sources in the data module are full repository-relative paths; compile these exact translation units, using their unchanged local headers. The original examples and manifest stay authoritative for the immutable starter.

| Chapter / route | Example ID | What the predicted change teaches |
|---|---|---|
| 38.1 os-processes/1 | os-processes-1 | Process-private parent value remains 3 while pipe message changes C17! → C23? and actual normal child status 7 → 9. |
| 38.2 os-processes/2 | os-processes-2 | Same-fixture exec and wait; change child status 9 → 6 **and both expected status comparisons**. A child-only edit deliberately returns parent exit 5 and prints exec_demo_ok=0. |
| 39.1 os-fd-io/1 | os-fd-io-1 | Actual pipe reads advance by returned length, not requested length; payload changes, at-least-two-reads and EOF stay true. |
| 39.2 os-fd-io/2 | os-fd-io-2 | Real helper executed with scripted returns; full interrupted transfer and shorter permanent-error prefix change bytes, zero progress still fails. |
| 41.1 os-readiness/1 | os-readiness-1 | Actual `poll`, drain before EOF even after hangup; preserve readiness/EOF flags. |
| 41.2 os-readiness/2 | os-readiness-2 | Actual nonblocking descriptor plus separate deterministic scripted retries; real bytes NO and scripted bytes OK. |
| 41.3 os-readiness/3 | os-readiness-3 | Actual local handler, sig_atomic_t flag, mask and restoration; restart_requested 0 → 1 is requested flag only, not proof of interruption/restart. Update the matching comment too. |
| 42.2 os-ipc/2 | os-ipc-2 | Real fixture-owned AF_UNIX socketpair; same lengths, changed frames, request write-half shutdown preserves the already-open reverse direction. This fixture ignores SIGPIPE temporarily, checks EPIPE, and restores the prior disposition; the default SIGPIPE action may terminate. |
| 42.3 os-ipc/3 | os-ipc-3 | Actual exchange publishes NO; separately scripted failure and retry-budget results preserve it; 10 acquired descriptor closes. |
| 43.1 os-loopback/1 | os-loopback-1 | Actual self-owned IPv4 loopback, ephemeral listener, accepted socket and client; byte Y → Z, three closes. Rebuild `local.c` with `local.h`. |
| 43.2 os-loopback/2 | os-loopback-2 | Actual loopback byte stream, framing independent of read boundaries, reply despite request EOF; rebuild `local.c`, unchanged `local.h`, `frame.h`, `framed.h`. |
| 43.3 os-loopback/3 | os-loopback-3 | EOF in second body does not publish a second frame or erase the first; same linked sources and headers as 43.2. |

Chapter 40's two native mapping routes are an earlier package. 42.1 is a prior browser-supported inline decoder and is **not** a NE4 route. Chapter order remains unchanged.

All traffic in these worked examples is fixture-owned AF_UNIX or IPv4 loopback: no remote endpoint, arbitrary destination, port probing, shell command editor, or general exec path. The only child exec target is its own compiled fixture. This is POSIX evidence, not general ISO C/Wasm, security testing, network timing, production server behavior, or physical performance evidence.

## Data module and editor binding

`dist/native-editor-ne4.js` exports a frozen object as CommonJS or browser global `FoundryNativeEditorNE4`. Keys are exact example IDs. Each entry has `route`, `example`, `file`, `sourcePath`, `sources`, `companions`, `prediction`, `edit`, `edits`, `review`, `evidence`, and `audit`.

- Present the prediction prompt and concise edit instruction in the editor-first lesson. Keep review/explanation as a subsequent reflection, not a fabricated measured result. These strings do not report execution success.
- `edits` is an ordered list of uniquely located source anchors (`from`, `to`, `selection`). Find the first unmodified anchor; after an intentional edit, let the learner locate the next. For 38.1 there are two anchors and 38.2 three. Do not apply replacements automatically, overwrite a saved draft, hardcode line numbers, or force a keyboard open at navigation. If an anchor no longer exists, label that fact and preserve the draft. An already-edited anchor is distinguishable from an absent/custom edit.
- `sources` is the immutable manifest source list; `companions` is the unchanged compiled companion C and included header list. None of these 12 requires switching source files or compiler UI. Refer only to fixed selected path `main.c`; continue to allow full separate workspace practice and optional independent checker commands via `audit`.
- The private run should always compile actual complete shipped files with the selected current draft; starter Run rebuilds actual original source independently. No shell typing on the primary route. Keep the current draft and companion source files unchanged by starter/build/run, and the mutable project separate.
- Actual result cards need historical compiler/version, original/current source SHA or equivalent immutable revision, exact raw retained stdout and stderr, explicit historical `stdoutTruncated` and `stderrTruncated` flags for both build and program stages, build and program exit, cancellation/timeout distinction and usable failures. E.g. child-only exit 5 is an executed program, not a build failure, and the scripted write-error example intentionally returns zero despite its printed transfer error. Render observed values, never display expected fixtures as measured.
- Expose both truncation flags on each stage/result card; if either is true, label the result incomplete even if the retained text and exit happen to match the expected pair. Retain the raw available prefix and clearly name which stream is truncated; do not present a success/exact-match summary or imply complete diagnostics. Missing truncation metadata is likewise not sufficient evidence for a verified exact pair.
- A missing guest feature, compilation error, actual run timeout, and stale/cancelled request are not a successful result. Keep original checks and real failure visibility. No widening deadlines, substituting inline results or redirecting to the mutable learner tree.

## Independent host qualification

Run from the repo with Python 3, Node and the real host compiler(s):

```sh
python3 tests/native-ne4-fixtures.py --receipts /tmp/ne4-host-receipts.json
python3 tests/native-ne4-fixtures.py --compiler gcc
python3 tests/native-ne4-fixtures.py --compiler clang  # only where actually available
python3 tools/check_os_processes.py --compiler gcc
python3 tools/check_os_fd_io.py --compiler gcc
python3 tools/check_os_e24.py --compiler gcc
python3 tools/check_os_loopback.py --compiler gcc
```

The independent stdout literals and safe changed-result controls live in `tests/native-ne4-cases.json`, not the lesson module. The independent test verifies module serialization in CommonJS and a Node VM browser-global context (not a rendered browser), exact route/file/manifest/companion inventory (ready native-only route set extracted from actual `course.js` and `part8.js`, retaining the supported inline 42.1), unique anchors, distinct actual output pairs and source digests. For each run, it creates a clean private source copy and run directory, compiles the manifest translation units with the worker's strict C17 flags, runs the real executable, compares literal output including final newline, exit and stderr, requiring both stream truncation flags false at build and run stages, and checks source bytes before/after. Reruns the original after each edited run, independently. No synthetic host output or use of lesson text as expected output. There are six additional executed control cases (one-only child status edit; short pipe; permanent scripted write error; changed readiness script; incomplete AF_UNIX frame; complete frame in incomplete-loopback lesson), two additional actual short noisy variants with deliberately capped host capture to verify that an otherwise exact-looking truncated stdout or stderr is rejected, an actual controlled compiler error, actual timeout of a fixed finite single-process variant in its own newly created process group, and recovery. It reports missing compilers explicitly without fallback. The four existing unmodified tools independently cover child normal-exit guards, exact error categories, actual pipe ownership/EOF, scripted output preservation, acquisition/cleanup failures, framed binary/boundary contracts and guarded loopback-only acquisition; the full default mode also verifies the existing actual learner CLI checks.

This host harness does not implement or verify the browser worker cancellation protocol, persistent drafts, readiness handshake, receipt/marker identity, or a real guest. Timeout control tests only its own host subprocess. Truncation controls use a post-capture cap on fixed bounded actual host streams (separate small test caps); they verify receipt/oracle handling, not the worker's live output-cap implementation, guest transport, rendering or diagnostic completeness. It cannot establish browser integration, offline availability, device IME/AT access or deployment.

## Required integration acceptance (still pending)

Only after the held native readiness problem is qualified at exact head and the prior 11 actual native editor-first pairs pass online and genuinely fresh verified offline:

1. Integrate this data in the shared editor/worker registries centrally; register exactly these 12 selected paths, preserving prior allowlists and source ownership. Include module in the shipped and offline release inventory. Reconcile route audit with accepted inline examples and package boundaries. Preserve actual worked examples, all prior checkers, full workspace and archive.
2. Check original and current actual guest receipt pairs against the independent literals in `tests/native-ne4-cases.json`, for **all 12**, freshly online and offline. Assert strict compiler provenance, source identity, stderr, actual exits, both stdout/stderr truncation flags on both stages, exact companion rebuild, mutable and immutable source preservation, draft restoration and source export. No tests may generate a success from expected literals.
3. Exercise the partial multi-anchor edit in 38.2, actual nonzero program exit, compile error and recovery, stale/cancelled results, bounded subprocess cleanup, and distinct original/current run cards. Exercise actual guest stdout truncation and actual guest stderr truncation separately (including exact-looking retained text), verify both build/run-stage flags and retained raw prefixes in the actual UI, and require incomplete/no exact-match status on any truncated result. Retest with complete streams; keep old receipts unchanged by subsequent source edits. Independent original OS checks must remain passing; host-only results are not guest results.
4. Review rendering and keyboard/touch at 320/390/768/820/1440 both themes: learner can predict, locate every intended anchor without forcing a keyboard open, edit manually, see Run while editing, compare actual outputs, and navigate without losing a source draft. No asynchronous focus theft; maintain accessible controls/status and raw streams. Emulated-viewport evidence is not a physical-device, IME or assistive technology claim.
5. Require exact-head comprehensive gates and independent learner/technical review, no remote release or self-approval from this package.
