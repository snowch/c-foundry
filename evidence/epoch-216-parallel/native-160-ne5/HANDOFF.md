# NE5 — actual atomics, scheduled requests and isolation (preparation only)

Base: `b699ed46978451e6c87c44fb29e50ea258e7a06d`. This is an isolated new
route-data module, an independently specified literal-output fixture, and a
strict real host compiler harness for seven routes. It does not change the
accepted examples, existing tests or main editor, registry, guest worker,
source pack, runtime or release. No Browser Linux readiness, publication or
independent acceptance is implied.

## Learner handoff

Use the original worked explanation, predict first, inspect the exact selected
source and run the starter independently, then manually edit and run current.
The prediction does not replace actual output. Compare actual stdout and status
with the independent expectation below, then explain the invariant. Keep
unrecognized or failed output visible as raw output; summaries are presentation
only and do not assert success. Preserve drafts on failed builds and across
Starter Run. Do not edit the original accepted examples or mutable project.

| Chapter / route | Exact file and edit | Independent starter → current expectation |
|---|---|---|
| 46.1 `atomics/1` | main.c: `unsigned each = 1000;` → 250 | relaxed, seq_cst, expected each 4000 →1000. Both variants: separate_total1, sorted loaded0,0; rmw_total2, sorted previous0,1. |
| 46.2 `atomics/2` | main.c: initializer `atomic_init(&state, 0);` →2 and exchange7→9 | previous0/current7 →2/9; SC trials40, both_zero0 unchanged. Separately (fresh starter, not cumulative) trials10 → previous0/current7 with ten trials and both_zero0. |
| 46.3 `atomics/3` | main.c: payload.value42→17, preserving release/acquire | published42 twice84 →17 twice34. Separately restore42 and use the documented join-before-read replacement; published42 twice84, changed source. |
| 46.4 `atomics/4` | main.c: local loop bound3→5 | local_volatile3→5; actual atomic_total4000 unchanged. |
| 66.1 `multi-client/1` | main.c: WORK_ITEMS8→6 | sorted reply list 1:1,2:2,1:3,2:4,1:5,2:6,1:7,2:8 → first six; clients2, scheduled8→6, unique/session_order/replies_match1, owner_total36→21. |
| 66.3 `multi-client/3` | **queue.h**: WORK_CAP4→2 | queue_bound4→2; full/timed_out/closed/fifo/drained1; open_try/open_expired1; first/next/replay_old_reply/conflict_preserved/invalid_preserved1 state8. Separate one-slot capacity is valid with same flags; zero capacity fails the existing static assertion. |
| 67.1 `isolation/1` | main.c: initial .a=100,.b=0 →90,10 | observations2000 consistent1, final100,0→90,10 total100; separate readings100,1 →90,11 mixed101; paired after99,1→89,11 paired total100. |

The first two atomic counter experiments demonstrate atomicity and the
sequentially consistent ordering contract, not physical hardware speed or
a proof from finite observations. Release/acquire publishing is separate
from indivisible increments; the alternative join path establishes completion
before both ordinary reads and never weakens flag synchronization. Volatile
here affects a local variable only. Neither a deliberately unsynchronized C
race, a scheduler trace, measured parallelism nor unbounded stress is required.

Request scheduling is actual producer/owner processing; sorted reply output
is not global arrival order. Per-session order is independently checked by
the owner while receiving. The bounded queue admits or rejects through real
condition/mutex calls, with the already-expired deadline check distinguished
from a future-deadline controlled observer. Immediate space can permit
admission despite an expired deadline. Replay returns the recorded old reply,
not a new mutation. Its separate bounded in-memory ledger does not establish
durable replay or response delivery. The later isolation sequence actually
executes separate main-thread lock intervals after joins; it demonstrates
why individually locked reads can disagree with one paired lock interval
without executing a C race. No fairness/starvation guarantee follows.

## Data integration boundary

`dist/native-ne5-routes.js` exposes `globalThis.nativeNE5Routes`:
- `routes`: example-ID keyed immutable data with selected `file`,
  `prediction`, ordered `edits` (literal anchors and instructions),
  `separate` (independent-from-starter optional alternatives), explanation,
  and optional host workspace checker note.
- `locate(id, sourcePath, source, step=0, separate=false)`: exact canonical
  `native/examples/<id>/<file>` identity and unique literal source anchor.
  Returns offsets and 1-based line or null; never changes the text, guesses
  another anchor or uses a same-named sibling header.
- `summarize(id, run)`: parses complete actual stdout with exit 0, no known
  truncation/timeout/cancel, empty stderr, and exact full shape. It reports
  actual wrong values rather than manufacturing the expected result. A
  summary is not a badge; compare independent expected values separately.

All seven routes use `-pthread` from the accepted manifest and strict
`-std=c17 -Wall -Wextra -Wpedantic -Werror -O1 -g`; none are ISO C
browser inline substitutes. `multi-client/1` links main.c and queue.c.
`multi-client/3` links main.c, queue.c and admission.c; both headers
remain present and the selected queue.h draft must be consumed by all three
units. The other five each compile main.c only. Source identity and exact
hashes are in tests/native-ne5-cases.json. Do not register 66.2 or 67.2/3
again: the three already-supported inline lessons are regression-only.

## Reproduction (host only)

From a full checkout containing these additions on the stated base:

```sh
python3 tests/native-ne5-host.py --receipts /tmp/ne5-host-receipts.json
node tests/native-ne5-route-data.cjs /tmp/ne5-host-receipts.json
```

Require a specific installed compiler with `--compiler gcc` or
`--compiler clang` (repeat for both). An unavailable requested compiler is
a hard failure; automatic discovery reports absence without substituting.
The harness verifies accepted source file hashes/manifest before compiling,
uses a fresh private source tree per variant, asserts unselected file
contents unchanged, builds actual manifest sources and captures commands,
exits, stdout, stderr and per-file digests. Positive starter and edited
sources each run three times, with one execution per auxiliary safe
variant. Successful header variants also record actual compiler -MM results
for every unit. The separate wrong-source control edits another lesson's
queue.h (same basename and anchor) and observes the actual unchanged target
capacity of 4, rejecting an edited-result claim. Wrong arithmetic retains
release/acquire but produces 17,51 which fails the independent 17,34 oracle.
Zero capacity is a compiler error with no executable; separate valid-source
nonzero-exit control prints the original local volatile line but exits 1,
so the summary is unavailable. No artificial non-atomic race is introduced.

The harness also compiles and runs the unchanged native counterparts for
66.2, 67.2 and 67.3 (not browser-inline evidence). Existing unmodified
`tools/check_coordination.py --compiler gcc` and
`tools/check_admission.py --compiler gcc` run separately on a native
Linux host with their original default check inventory and repetitions
(50 close and 50 space timed waits per tested capacity, plus actual
injected non-timeout error at each capacity). Never bring that observer
or its future-deadline stress into primary guest runs; Browser Linux
previously timed out. Do not lower its checks to manufacture a pass.

## Evidence and remaining gates

Actual host GCC ran all seven starter/current pairs three times each,
three auxiliary variants, three negative controls, wrong-header-target
control and three unchanged native regression counterparts. Both accepted
host-check scripts also passed with their original defaults. Node checked
pure data, stale/ambiguous/wrong-file anchors, actual wrong outputs,
nonzero/truncated/cancelled/malformed controls and actual captured
stdout against all summary expectations. Clang was unavailable on host;
no fallback or Clang pass is claimed.

Before integration: reliability and header support must be accepted on
the corrected runtime. Central ownership must merge route registry and
worker allowlists plus source-pack/build concerns; keep actual compiler
capability/error visible. Verify all real guest online and genuine fresh
offline starter/current runs independently, identity/restore/backup/download,
real private header rebuild while other files and learner projects stay
unchanged, complete existing inline and original test inventory, touch/
keyboard viewports in both themes, and exact-head comprehensive release
gates plus independent technical and learner approval. No physical mobile,
assistive technology, host topology or speed claim. This prep is not a
remote action or approval, and not eligible to mark these seven routes
complete until that acceptance.

### Exact local transfer receipt (added outside the commit)

Candidate **10956f563d59efbb860492f40d273eb77f53a97b**, parent
b699ed46978451e6c87c44fb29e50ea258e7a06d. Bundle
`/workspace/scratch/native-ne5/ne5.bundle`, companion
`/workspace/scratch/native-ne5/MANIFEST.json`, receipt files
`restored-host-receipts.json`, `restored-host.log`, and
`restored-route-data.log`. The incremental bundle was imported into a
fresh sparse object-backed verification repository using the exact parent;
the exported exact candidate files reran the harness and Node suite
successfully. Existing inherited deep-alternate Git warnings appeared;
bundle verification/unbundle/commit archive commands exited successfully
and the five additions' object hashes and bytes match this manifest. No
remote push, deployment or approval. No overlapping branch edits. Host
compiler is GCC; Clang is genuinely absent from searched host paths.
