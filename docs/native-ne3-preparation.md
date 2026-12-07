# #160 NE3: native file interchange and portable contracts — preparation gate

**Status: host-native qualification only; no primary editor registration or guest/browser pass.**
Based on exact commit `b699ed46978451e6c87c44fb29e50ea258e7a06d` (tree
`d92b552e7a34d1e367565dc46d3e019e835084b7`). This package adds proposed route
data and a separate actual execution oracle. No accepted native source, original
manifest/test, reference implementation, editor, worker, deployment, or runtime
is changed. Integrate only after the existing native readiness fixes are
independently accepted and the original eleven routes pass live guest gates.

## Qualified source and learner contract

All ten are the selected **whole** `main.c` from the named path under
`native/examples/`, with other actual source units and headers recompiled
unmodified and exactly one original input case (empty stdin). The strict
worker-compatible flags are `-std=c17 -Wall -Wextra -Wpedantic -Werror -O1 -g`.
Link the existing manifest libraries **after** translation units. No fast-math,
numeric substitution, mock interpreter, prebuilt result or generated C lesson.
The independent oracle in `tests/native-ne3-cases.json` pins SHA-256 of all C
and header files, exact compile source lists, flags, exact full stdout
(including newline), build/run success and additional safe boundary variants.
The browser module contains prompts, literal location anchors (not
auto-edits), explanations and summaries extracted from actual result streams;
it does not carry the expected starter/edited stdout or generate compiler output.

| Route | Actual directory; other compilation inputs | Learner edit and verified result |
|---|---|---|
| 30.5 `ship/5` | `ship-5`; no separate units | Second checked insert Grace80; rows 1→2, close/equal flags 1. Duplicate ID exits 1 after successful build. |
| 30.6 `ship/6` | `ship-6`; no separate units | Header version 2→3 rejects/preserves sentinel; version 1 accepts empty and replaces sentinel. Actual load status reported. |
| 30.7 `ship/7` | `ship-7`; no separate units | Five ordered edit anchors. Append checked Ken70 insertion; independently extend table/count, byte-array size, header count and third-row literals; 2/88→3/128 equal=1 exact=1. Insert only or wrong third-row score byte exits 1 after successful build. |
| 32.8 `c-guarantees/8` | `c-guarantees-8`; `-lm` | one=1→2. Rounded sum unchanged; rounded_big 9007199254740992→9007199254740994; increment lost1→0; difference0→2; spacing2. |
| 32.9 `c-guarantees/9` | `c-guarantees-9`; `-lm` | parse_finite("nan")→"inf" AND inf_rejected label; actual classification unchanged, rejected/preserved1; finite -1.25 accepted. Separate malformed 12x and finite 0.5 on fresh sentinel. |
| 32.10 `c-guarantees/10` | `c-guarantees-10`; `-lm` | Only `lost=scalbn(source,-1)`→0; scaled_to_zero1→0, finite_subnormal1 and lost_is_subnormal0→1. Half capability check must remain unchanged; changing it exits 1. |
| 33.1 `portable-c/1` | `portable-c-1`; no separate units | portable→still portable; actual checked ISO C stream output. Separate missing comma fails build with real diagnostics/no run. |
| 33.4 `portable-c/4` | `portable-c-4`; `core.c host.c sink.h` | Partial sink cap2→4. Denial unchanged; short reject1→0, short bytes2→4, prefix_ok1. Cap3 still rejects with three bytes. One actual callback. |
| 33.9 `portable-c/9` | `portable-c-9`; no separate units | Grace/newline→Linus/no final newline. Actual source SHA changes but revisit=1 and clean_eof=1 remain. Missing second record exits 1; optional explicit printed strings are independently checked as Linus/Linus. |
| 34.2 `hardening-tinydb/2` | `hardening-tinydb-2`; `codec.c portable.h` | Header version99→1 accepts empty/replaces sentinel; version2 rejects/preserves. No migration or new CLI policy. |

The floating routes retain their original binary64 static checks, NaN/Inf
support checks, round-to-nearest guards and gradual subnormal check (where
applicable); their exact values are **conditional on the actual platform**.
Compiler absence or a failing guard is not a pass. Under current worker
contract GCC is the actual guest compiler. No compiler toggle is needed to
integrate NE3 itself; do not confuse host GCC/Clang qualification with
guest compiler availability or other pending packages' selections.

### 30.7 multi-edit detail

1. Run original; predict exact independent new table and byte layout before
   changing any positive result.
2. Add the checked third insertion and run current with all original expected
   bytes still intact. Actual exit 1 with no stdout; build exit 0.
3. Append expected logical row `{3,"Ken",70}` and count=3.
4. Resize expected array from 88 to 128 and set header count [6]=3.
5. Add `[88]=3,[92]=0x4b,[93]=0x65,[94]=0x6e,[124]=70`, leaving the other
   bytes zero. Run current; require exact whole output and exit 0.

The harness independently specifies literal original and edited byte
sequences and verifies the designated C expected initializer against them.
The real source itself compares serialized bytes, strict EOF, loaded rows,
source rows and close success. A wrong independent score byte (71) is a
separate actual exit-1 control. Do not auto-update the expected data; a
roundtrip between two matching bugs would not establish interchange.

The existing original release extension stays separate: from a safe mutable
workspace with unchanged `persistence-5` sources, preserve any existing
important `people.tdb`, then use
`make example EXAMPLE=persistence-5 KEEP_FILES=1 RUN_ONLY=1` and
`python3 tools/check_release_fixture.py .build/files/persistence-5/people.tdb`
(use the exact path displayed by make). The existing checker accepts **only**
the original 88-byte two-row artifact; don't apply it to the three-row private
demo or grant an automatic verified-export badge. The host harness builds the
actual existing persistence example in a fresh separate directory and checks
the actual retained file with the existing checker before cleanup. It also
runs the existing real two-reader compatibility checker through each available
compiler on its eight independent canonical/malformed/version fixtures.
Retain these optional Linux commands, not a second mock editor or persistent
private worker file subsystem. No physical durability claim.

## Reproducible preparation checks

From a complete checkout containing this package:
```sh
python3 tests/native-ne3-host.py --receipts /tmp/ne3-host-receipts.json
node tests/native-ne3-route-data.cjs /tmp/ne3-host-receipts.json
# CI with both installed may require both, rather than accepting missing tools:
python3 tests/native-ne3-host.py --compiler gcc --compiler clang --receipts /tmp/ne3-both.json
```

Observed on this preparation machine: GCC 14.2.0, x86_64 Linux/glibc 2.41,
all **10 starter/current pairs + 13 controls** passed, exact source SHAs and
immutable original files verified. The original separate 88-byte export +
existing independent checker and the eight existing two-reader compatibility
fixtures also passed. Clang was not installed and was explicitly reported
UNAVAILABLE, not credited; repeat with a real available Clang before
dual-compiler acceptance. The route-data test additionally verifies all
literal unique selection anchors, their ordered five-step application,
source fingerprints and exact summaries parsed from actual host receipts,
with nonzero, either stream truncated, timed-out, cancelled or unknown output falling back to raw
streams. This is not the primary editor or guest. Script uses bounded actual
compiler + program subprocesses and fresh temp dirs, not shared worker code.

Local evidence (outside repository): `/dev/shm/native-ne3-host.log`,
`/dev/shm/native-ne3-host-receipts.json` (exact commands, version,
source digest, build/run exit/stdout/stderr, artifact bytes and checker streams).

## Minimal integration handoff after reliability gate

1. Retain authored reading/practice content and source metadata. At agreed
   accepted base, load `dist/native-ne3-routes.js` before `readings.js` in
   `dist/index.html`. It exports `globalThis.nativeNE3Routes` with frozen
   `routes`, `locate(id, source, step)` and `summarize(id, run)`.
   Reconcile with any central route-data registry from NE2, not another
   competing editor. Build offline normally using `tools/build.mjs`
   (copies dist into site; actual guest assets and offline release regenerated).
   Verify the new module is included in the exact release inventory.
2. In the primary existing `dist/readings.js` native editor path, register
   these ten route IDs/file/prediction/edit instructions. Keep editor first,
   starter/current comparison, authoritative full source, and existing
   optional Linux workspace/check commands (particularly the two independent
   checks above). Render a compact keyboard/touch-accessible selection for
   each of the distinct steps on ship-7; never programmatically apply an
   edit. A missing/changed anchor must preserve the draft and offer
   instructions, not silently edit some other occurrence. No new inline
   simulator or alternate workspace panel.
3. In `dist/browser-linux.js`, register these ten targets; use the module's
   exact unique anchors and returned range/line for the selected step.
   Existing `locatePilot` currently supports one regex capture, so explicitly
   support step selection on 30.7 and preserve selection without focus. Keep
   the path-keyed draft and earlier-draft result semantics. In
   `pilotSummary` use `summarize(id,run)` when available; null is a raw
   stream fallback, never a prediction. Retain actual compile and program
   exit status independently. In particular a successful build/exit 1
   on a bad fixture is not a compiler failure. For numeric guarded-source
   gate failures, expose the genuine diagnostic/exit; no fallback answer.
4. Add ten exact `main.c` choices to `EDIT_FILES` in the accepted
   `tools/local-linux/native_example_worker.py` only. Continue to compile
   from the real manifest sources, copy complete immutable reference tree
   per request, select only one draft, preserve exact flags and link -lm
   after sources. No new command interface, compiler override, other
   source-edit permissions, retained private files, or timeout widening
   needed for NE3. Existing guest request ownership, source limits, error
   distinction, cancellation and cleanup must remain enforced. Require
   observed actual guest build/run receipts bound to exact request and
   source SHA-256 (both submitted and executed) or equivalent independently
   evidenced source identity, especially for unchanged-output 33.9.
5. Run existing tests untouched plus these independent host and route-data
   tests on the exact integration base; require actual guest exchange pairs
   on every route, with starter/current source and result identity, literal
   whole stdout, both exits and non-truncation. Exercise safe boundary
   alternatives, source-only/wrong-byte failures, true compilation failure
   and unchanged-output distinct SHA. Verify allowed companion rebuilds,
   mutable workspace unchanged, existing saved drafts and cross-route
   source ownership; real invalid selected file still rejects. No synthetic
   browser receipts as acceptance.
6. Independent primary-browser qualification: actual real starter/current
   for each lesson via actual controls (not direct worker/terminal API),
   source changed manually, correct selected step and line including 30.7
   five edits, rendered output/diagnostics, retained starter and stale
   result labeling after new edits, navigation reload/download and cleanup.
   Repeat actual guest execution fresh offline using the exact cached
   release, not a previously hydrated guest only; test mobile 320/390px
   fit/tap controls, keyboard focus and no clipping. Preserve earlier 11
   native lesson pairs, existing inline routes and project archive behavior.
   Require independent exact-head technical and learner reviews, required
   CI and deployed acceptance before #160 completion claims.

The separate readiness work remains the deployment gate. There are no
current actual guest/UI/offline/mobile receipts in this preparation package.
