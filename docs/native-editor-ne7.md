# Native editor NE7 — F5 preparation, not an integrated editor rollout

This increment supplies seven **current** worked examples in Part Nine (77.1–3
and 78.1–4). They are native-only actual programs; none is an inline browser
simulation. All compiled comparison sources, headers, original project/reference
modules, manifest and existing independent project tests remain unchanged.

## Package contract

`dist/native-ne7-routes.js` only defines frozen route data and helpers. It is
not loaded by any existing editor or shared registry. Integrate it centrally
only after the native runtime/readiness and cumulative predecessor gates.
External route IDs use the actual example folder names.

For each route, pair a prediction of complete original output with one
unique, case-sensitive anchor in that route's selected `main.c`. The locate
helper rejects missing/repeated anchors, any other selected file, and unknown
routes; it never changes editor text. An edit is performed by the learner,
not automatically applied. Preserve actual complete file paths and ordering;
the source manifest pins two translation units for each portable codec example
and seventeen for each POSIX service example. Use the exact original
`-Inative/projects/tinydb` include flag and the actual four POSIX flags (include,
`-pthread -DDB_SERVICE_POSIX -DDB_COORDINATOR_JOURNAL`). The actual wrappers
include the separate accepted `.reference` collaborators; keep all actual
project headers/dependencies in the same relative paths. No separate service
implementation or invented SQL dialect is introduced.

Optional summary extracts only **actual** complete result fields, with strict
exit-zero, empty stderr, exact false timeout/cancel and **both** stdout/stderr
truncation fields explicitly false. A summary is interpretation, not assertion
of correctness: a valid but different score or cut is displayed honestly.
Show raw results and actual diagnostics regardless; compile failure, failed
program, cancellation, incomplete results and nonmatching formats must not be
silently replaced by a predicted result. Separate literal independent oracles,
not the summary or parse, establish correctness of the prescribed edit.

| Route | One edit | Independent change (retain all other fields) |
|---|---|---|
| 77.1 service-frames/1 | cut1 → 3 | first used3, remaining consumed33; still publish only full 34-byte payload |
| 77.2 service-frames/2 | Y → Z | second value and preserved output Z; same invalid stop and counts |
| 77.3 service-frames/3 | score10 → 11 | literal bytes `00 0a 01 00 00 00 08 0b 03 4c 69 6e`, decoded row8,Lin,11; length header unchanged |
| 78.1 local-db-service/1 | INSERT score10 → 11 | SELECT score11; codes0,1 and generation1 unchanged |
| 78.2 local-db-service/2 | cut1 → 8 | sent parts8,35; actual reply `00 01 00`, one complete request, clean EOF |
| 78.3 local-db-service/3 | initial INSERT score10 → 11 | both local clients still agree on full response; score11 |
| 78.4 local-db-service/4 | INSERT score10 → 11 | request1, complete replies0, generation1, copied row8,Lin,11 |

In the decoder, clean EOF (FRAME_EOF) requires a nonfailed decoder with
no pending frame bytes; partial header/body at EOF is FRAME_TRUNCATED and
an invalid-length poisoned decoder remains FRAME_INVALID. For the response
example, db_response_encode produces payload p, db_frame_encode adds the
length header to form printed frame f, and db_response_decode decodes p,
not a reparse of f. It validates exact payload length and fields. The preceding
frame-feed examples and original codec controls separately test framing.
The stream receiver may see both submitted chunks together or split across
reads: the printed chunk lengths are not receiver read sizes, packet counts
or timings. The simple caller send_all/read_all advance by positive returns
and fail on nonpositive returns, without automatic EINTR retry; the actual
service worker handles recoverable I/O under bounded policy. SHUT_WR closes
only the sending half and leaves the already-open reading half for the reply.
After the complete frame and drained buffered request bytes, the service
observes clean EOF. Actual F5 service owns only accepted/validated connected
descriptors; validation failure transfers none.
The caller owns one started journal coordinator. Its finite workers join,
then the caller cooperatively closes/drains/collects/joins/destroys the owner.
All service tests stay on connected AF_UNIX or IPv4 127.0.0.1 loopback,
with bounded I/O, actual journal queue limits and independent process-group
timeouts. No arbitrary peers, exposed listener, network timing claim or
production service guarantee. The worked standalone programs terminate on
exceptional setup/I/O paths, relying on process exit to reclaim descriptors;
do not imply every failure follows their normal explicit cleanup path.
One successful logical publication can precede failed output; a missing
acknowledgement means the peer's outcome is unknown. Observe separately
rather than automatically retry. This is not a physical durability,
exactly-once delivery or remote-commit claim.

Checkpoint 16 is the separate learner-owned cumulative `service.c` (fifteen
earlier modules retained), `make project PROJECT=tinydb-service` without
`REFERENCE=1`. A demo edit or completed demonstration is not checkpoint
completion. Preserve portable codec separately from POSIX mode. Save
individual source drafts; export and restore the complete project archive.

## Independently runnable host checks

From the actual repository root use:

```sh
python3 tests/native-ne7-host.py --output /tmp/ne7-host-receipts.json
node tests/native-ne7-route-data.cjs /tmp/ne7-host-receipts.json
python3 tools/check_tinydb_f5_examples.py --compiler gcc
python3 tools/check_tinydb_f5.py --compiler gcc
python3 tests/linux-work-archive.py
python3 tests/native-ne7-archive.py --compiler gcc --output /tmp/ne7-archive-receipts.json
```

The preparation fixtures pin actual source/project bytes, seven independent
starter and edited output literals, seven distinct benign wrong-result controls,
an actual compile rejection (undeclared cut), an actual response encode
rejection (score101; exit1), and a fresh original replay. Each run uses fresh
private source/project copies and a separate disposable working directory;
only the expected empty base file is produced by service example runs.
The complete streams and exact provenance are captured. A host compiler not
installed is reported as unavailable, not emulated/substituted.

The existing examples and project checks remain independent. F5's actual
project tests include all codec lengths/splits, both local transport kinds,
one-byte/EINTR/EAGAIN/partial reply behavior, clean versus truncated EOF,
capacity/failure and actual journal replay/verified restart; their unchanged
wrong-result rejection controls are still required. The new archive harness
uses the actual work archive CLI with distinct producer and consumer host
homes and sixteen **marked disposable** complete fixture modules, built
from the accepted implementations (portable column variant). Verify bytewise
restore of all project files and auxiliary fixture files and rerun all ordinary
cumulative project targets after restore, not `REFERENCE=1`; capture the
ordinary profile and input hashes. No actual learner archive/real guest is
used or claimed. This is not an export of the complete course tree.

## Gates still pending

This preparation requires independent exact-commit review before integration.
Central integration must preserve all original eleven genuine online and fresh
offline pairs, previous packages, worker readiness and source-path ownership.
Require all seven NE7 original/current guest pairs: literal raw stdout/stderr,
actual exit and completion, real compile/wrong-result/nonzero controls,
truncation/timeout/cancel, correct selected-file/companions, source download and
reset, persistent drafts, freshly offline operation, real guest full archive
restore and ordinary project checks (plus existing F5 gates). Review actual
desktop/mobile touch/keyboard/accessibility behavior, CI and independent
learner/technical acceptance before deployment. No browser, v86 guest, hosted
deployment, physical device, network or performance proof is supplied here.

## Scoped full-compiler capacity observation

The read-only actual v4 run 47717196649 measured the 17-translation-unit
local database service builds near the former 180-second private compiler cap
in a fresh saved offline guest. The final edited local-db-service/4 request
obtained its own live ownership receipt but exhausted that compiler cap before
any executable result; compiler streams were empty and this was not a semantic
program failure. The available raw evidence does not locate an individual
translation-unit bottleneck.

The proposed narrow correction keeps the entire original fresh GCC
command/flags/all companion translation units, private source copies,
entry/draft identity, bounded streams, and 30-second program capture. Only the
four exact local-db-service/1–4 17-unit manifest identities get a 210-second
compiler budget and matching finite 270-second browser post-request window;
the other worked routes retain 180/240 seconds and startup/nonce limits stay
60/30 seconds. Learner source/packet fields cannot opt into a larger budget.
The guest worker records actual monotonic build start/finish, exact request,
source, manifest and command identities for those four routes. The actual
guest suite reads those records from the retained worker independently of the
learner result cards and fails closed on missing, stale, contradictory or
incomplete evidence. No object/executable/outcome is reused or cached. This is
a bounded capacity proposal, not an actual guest success, full private project
provenance, or a verified runtime improvement until separately qualified.
