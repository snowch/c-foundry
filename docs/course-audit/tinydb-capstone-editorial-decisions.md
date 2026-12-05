# TinyDB capstone and checkpoints 1–5 — contextual decisions (#13)

The old capstone page was an isolated overview with a foundation button and
a separate bundled demonstration. Part 5 now leads to the actual capstone URL.
The SQL-to-row illustration is a conceptual path, not executable code or a C
initializer; checkpoint 2 handles its displayed INSERT form. Checkpoints 1–5 are available as a continuous learner-owned
starter: owned table, bounded INSERT/SELECT parser/executor, portable save/load, bounded packed pages and an ordered index. UPDATE/DELETE
syntax, pager cache/backing file, cache-aware and
columnar/SIMD access, recovery, concurrency and network integration remain
outstanding. Existing readings and workshop routes are preserved.

## Contract and evidence

- The project at `native/projects/tinydb/` starts with a buildable TODO
  module. Its bounded table owns inline row values; copied input values
  do not alias the caller’s original buffer, and the returned row belongs to
  the caller rather than the table. Use named fields, not padding bytes.
  IDs, byte lengths, scores, duplicate/full precedence, absent results,
  stable order, failure invariants and reuse are independently specified.
- `tests.c` is a separate caller. The starter fails at its first insert and
  `.reference/table.c` passes the same checks. The runner uses a separate
  build destination for reference and student code and runs in a temporary
  working directory. The regression uses a known-correct edit in a scratch
  copy and seven deliberately wrong contract variants, including update-specific ID validation and nonempty failed-find output; it does not claim
  to evaluate actual novice solutions. Native sanitizer results cover
  executed paths only.
- The capstone prediction uses novel IDs, names and operation order compared
  with the provided acceptance fixture. The answer is a native disclosure,
  not an automatic claim of mastery. Browser Linux guest GCC and Clang
  execute the actual project commands; the inline Wasm runner is separate.
- Preserve the learner-owned module through explicit whole-work export and
  separate module downloads. The full archive is a course snapshot; restoring
  only table.c to an untouched starter can preserve newer course tooling.
  Never extract the original bundle over edited work. The runner and
  reference do not overwrite the source. The guest is temporary and browser
  reading marks/drafts are not backups. Initial and recovered fixtures in
  the browser tests use isolated new guest contexts, not learner files.
- The bundled C TinyDB in command workspace remains a separate demonstration,
  not an already assembled learner project. No concurrency, physical
  durability or performance claims are made.

The separate audit covers the actual capstone route and entry link, commands,
native contract and starter/reference/test lines and runner. Source mirrors
and the existing Part 5 hub ledger are regenerated. Responsive Chromium and
actual runtime tests do not establish novice effectiveness or physical-device
usability.

## Checkpoint 2 continuation

The second checkpoint adds query.h/query.c and an independent caller in the
same directory. It does not change table.c, table.h or the first caller.
The deliberately small grammar consumes exactly one statement; numeric
range checks precede arithmetic, name bounds precede stores, and parse
failure leaves the caller-owned statement unchanged. Successful execution
delegates to the learner's existing table API. The separate reference build
uses both reference modules; the student build uses both student modules.
The scratch regression proves a correct parser alone cannot pass with the
unfinished table, verifies a known-correct isolated edit and four wrong
contract variants, and never modifies the original sources.

Keep both learner modules and the work archive, with explicit separate
downloads to carry work across newer course versions. No full SQL, parser
robustness proof, portable pager/index, production engine, physical storage
durability or mastery claim. The new exact delta is pinned to the prior
checkpoint inventory; the original historical baseline remains reconciled.

## Checkpoint 3 continuation

The third checkpoint adds persistence.h/persistence.c and its independent
caller to the same project. The table and query contracts remain compatible.
The TDB3 format uses explicit magic/version/count and big-endian ID, byte
score, byte name length, then nonzero name bytes. It is separate from the
Chapter 25 TDB1 and pager examples. Tests use an independent byte fixture,
complete truncated prefixes and malformed fields, duplicate IDs, extra bytes,
actual supported stream errors, and named-field comparisons. Loading uses
a temporary table and commits only after complete validation and close.

The reference build uses all three separate references. The regression
uses an isolated project copy to verify starter failure, both earlier
student dependencies, known-correct edits and wrong-result variants.
The capstone provides a novel byte prediction, actual inspection command,
and three-module export and explicit fresh-guest recovery guidance.
Accepted output and close do not establish durability. The exact delta
preserves the preceding query inventory and the original historical ledger.


Independent review added a full-width ID fixture (01 02 03 04) on supported
int widths, checked separately for save and load. Explicit negative save
tests construct malformed table objects and verify preservation of the exact
destination bytes before truncation. Controlled encoder checks cover upper
ID byte loss, missing duplicate verification and invalid score acceptance.
Nonterminated names are tested only against the correct bounded validator.

## Checkpoint 4 continuation

The learner pager encodes named row fields in 64 total bytes per page
including count and two directory bytes per slot. It packs the actual TDB3
loaded logical table after query and table operations, and independently
decodes and validates all active pages before committing. Page IDs and slot
IDs name live records in one packed snapshot, with caller-owned row copies
and a logical encoded byte offset. Repacking can change the locator. The
original compaction, inspector and cache exercises continue independently;
this checkpoint introduces neither a backing page file nor cache eviction.

The independent caller covers exact fit, one-byte-over, maximum page count,
literal encoded pages and second-page lookup, invalid metadata and
unchanged output. A length-16 name with an interior NUL is rejected rather
than silently truncated; independently valid pages with 7+7+2 distinct
short rows are accepted, but 7+7+3 exceeds the global table capacity and
is rejected with unchanged outputs. Controlled wrong-result checks detect
page base, slot selection, exact fit, noncanonical bounded gap, embedded
NUL acceptance, ignoring global DB_FULL, partial destination commit and
loss of upper ID bytes on supported targets. The previous three student
contracts remain intact. Capstone adds
the Part 6 entry and independent prediction, with four-module export and
fresh guest recovery. Audit chain pins actual checkpoint 3 inventory.

## Checkpoint 5 continuation

Chapter 27 retains its six editable examples and mutable tree contract. The
learner index applies directory minima, a two-and-three split and ordered
leaf links to a packed snapshot. It stores integer leaf IDs and page/slot
locators, resolves rows through the learner pager and copies output. The
checkpoint uses inclusive ranges. The original example uses a half-open
range and separately teaches redistribution after deletion.

The independent fixture executes nine INSERT statements through the earlier
modules and checks directory minima, literal page/slot assignments, and
complete rows across inclusive ranges. Maximum ascending, descending and
mixed insertion orders, invalid snapshots and copied outputs are checked
separately. The capstone provides hidden prediction comparisons, five-module
export instructions and a comparison of the two range contracts. The current audit delta pins the checkpoint 4 inventory.

## Checkpoint 6 continuation

Chapter 28 connects each original runnable example and practice to the
bounded learner planner, while distinguishing the standalone join and cost
models from the actual single-table interval contract. Six modules execute
the original nine-row fixture; independent 9/8, 9/9 and 9/16 estimates
exercise selection and tie behavior. Forced paths independently compare
ordered IDs and named rows. Counters exclude pager validation, sorting and
internal traversal; no physical speed claim is made. Active snapshot bytes
and page count bind plans to immutable snapshots, not addresses; a changed
row with unchanged page count rejects without publishing either output.
The independent caller checks that stale bytes, skipped matching rows,
tie-breaking and exclusive upper bounds cannot pass. The new audit pins
the accepted checkpoint 5 inventory, preserving earlier decisions.
Current-version archive recovery covers all six learner modules.

### Checkpoint 6 independent call observation (review correction)

The initial independent caller checked named rows and planner-reported
counters, but both a scan disguised as an index path and range-only
routing of a point request satisfied those checks. The test-only adapter
now compiles the actual selected learner/reference index source with its
point/range names renamed and forwards from the actual public entry
names. The caller resets observation just before execution, checks one
correct point or range call with the requested bounds, and checks zero
entries for scan, invalid and stale requests. The old two mutations passed
before this addition; both now fail at the observed point-call assertion,
without changing any production API, earlier module source or contract.
All old ordered-row, estimate, counter, stale and cumulative recovery
checks remain.

## Chapter 29 and checkpoint 7 — replay complete transactions

The predictor table and transfer question use independently written TDB3 and
TDL1 fixtures. Checkpoint 7 extends the six existing learner modules through
`db_load`, the logical table operations, and a fresh packed/indexed plan. The
caller distinguishes a short record from a complete open transaction,
checks exact commit offsets and preserves both outputs on a malformed log
or base failure. The original six Chapter 29 programs and their smaller
models stay in the lesson sequence. Each lesson now connects its existing
contract to one learner decision in the seven-module exercise.

The guest suite checks the incomplete starter, separate reference and
isolated student edits with both compilers. It downloads the edited recovery
module and checks all seven module edits and contracts after a fresh offline
work archive restore. The portability target runs the same literal caller.
Replay takes a caller-provided byte buffer. Physical persistence remains
subject to the separate POSIX and host contracts.

## Checkpoint 8: assemble actual selected learner modules

The new app owns one initialized logical table. It delegates SQL to the
existing parser/executor, file and replay actions to the corresponding
modules, and range actions to a fresh pager, index and planner. Distinct page,
database, file and recovery statuses are preserved; no cached plan, mock
backend or separate hidden logical state. The literal independent caller
checks TDB3 byte order, TDL1 open/short/complete and invalid commits, named
row results and work estimates/counts, separate output preservation, empty
and full state, an independent different transaction and missing/corrupt
base. The scratch driver compiles actual selected learner modules, rejects
each individually unfinished module at runtime and seven deliberately wrong
orchestration policies. No learner source is overwritten. The browser checks
actual launch context for app.c, literal predictions, exact draft export and
current-version offline recovery. Native/guest/portable checks and genuine
eight-module archive recovery remain required independent merge gates.

## Checkpoint 9 — copied columns and inclusive selection

Refs #13 [prepared columnar contract](https://github.com/snowch/c-foundry/issues/13#issuecomment-7348632714), [SIMD applications](https://github.com/snowch/c-foundry/pull/128) and [accepted Contents](https://github.com/snowch/c-foundry/issues/13#issuecomment-7378044283). This is the whole Chapter 43 follow-up, not a new SQL parser or second backend. All three accepted original C examples and edited outputs remain unchanged; the new reading passages and practice connect each mechanism to the ninth learner-owned module.

The column snapshot validates the actual initialized table and copies IDs and scores in insertion order. Independent literal caller checks masks 5,11,1, indices 0,2,4,5,7,8, complete IDs and sum 525; a changed table leads to a fresh sum 625 but leaves the earlier copy unchanged. Empty, short and full batches, all/no matches, domain endpoints, duplicate/invalid IDs, malformed names and invalid scores/thresholds retain separate initialized outputs on failure. The reference can compile SSE2 only on the x86-64 baseline and uses a scalar tail; the portable path is always usable, including a forced-portable build. Neither vector width nor generated instructions establish speed.

Actual local GCC 14.2.0 (Debian 14.2.0-19), target x86_64-linux-gnu, C17 `-O2 -S` emitted `pcmpgtd` and `movmskps` in the automatic reference. The same command with `-DDB_COLUMN_FORCE_PORTABLE` emitted neither of these instructions. This is local compiler evidence, not a universal code-generation claim or physical timing. The independent caller and scratch negative controls compare actual normal/forced-portable results rather than assume a path passes. Local Clang was unavailable; hosted native and real guest GCC/Clang, portability/exchange and fresh offline cumulative nine-module archive restoration remain required.

The new capstone inventory and exact column delta preserve the prior eight-module and profile-only decisions; Chapter 43 prior original/replacement pairs remain intact with appended reviewed sentences. The cumulative Linux guest runs each selected learner/reference project separately and restores the edited ninth module in a fresh offline guest along with the eight prior ones. Current named Contents receives the real checkpoint heading; no extra reading/practice marks. No old-version migration or physical-device claims.

### Checkpoint 9 independent review correction

[Finding 1](https://github.com/snowch/c-foundry/pull/130#issuecomment-7379637963) reproduced on the actual default GCC learner command in an isolated tree: a complete portable-only C solution failed the old `automatic.path==DB_COLUMN_SSE2` assertion. AUTO permits SCALAR; the normal learner command now accepts a truthful scalar-only implementation even on an SSE2-capable target. The explicit reference target alone passes the strict caller flag; actual full-result, portable and short/empty-tail path checks remain mandatory. The separate pure C comparison source never enters the student's build silently. The native scratch checker and cumulative hosted guest edited/restored journey use that real portable-only answer without a force macro. Reference path checks independently reject disabled compiled specialization and misreported paths; portable and invalid enum controls reject false path reports even when results otherwise agree. This separates actual instruction evidence for the reference from the required portable-first learner contract.

### Exact hosted guest reference-target correction

On independently source-approved head `6257c2c38cd2f50b12fe35237a1fca7a1073c9ae`, [guest-checks job](https://github.com/snowch/c-foundry/actions/runs/47118614044/job/144296296341) completed the first eight modules, the ninth GCC starter rejection, and the actual strict reference command with exit 0 and correct masks/identities/sums. Its JavaScript frame assertion wrongly hard-coded `auto=sse2`; actual reference reported `auto=scalar portable=scalar`. The same run's [architecture guest log](https://github.com/snowch/c-foundry/actions/runs/47118614044/job/144296296779) identifies an i586-alpine-linux-musl GCC linker, not a guaranteed x86-64 guest. The host and browser guest are distinct execution targets.

The reference frame now probes the actual selected compiler's target and predefined `__x86_64__` / `__SSE2__` macros with the reference language, optimization and reference-define flags before running the unchanged strict C caller. The independent JS oracle requires exact target and macro evidence, calculates the expected path, and verifies the actual path plus all literal results. On capable x86-64, a scalar or falsely labeled result still fails; on non-x86-64 or without SSE2, the correct reference is scalar. Separate portable-only learner and restored guest checks still require scalar. Missing, duplicate, invalid or contradictory compiler/path evidence is rejected. No learner code or curriculum order changed. Current runner cancellation and full fresh same-head CI remain separate gates.

## Checkpoint 10 — composed range and filtered aggregates

The existing column snapshot remains the ninth module. The tenth module
calls its selected learner implementation, intersects lower and upper
exclusion masks, selects live indices in storage order and reduces copied
scores. At hi=100 it skips the excluded threshold because the accepted
threshold domain ends at 100. No new SQL or storage backend.

The independent caller walks actual table rows; compares masks, order, IDs,
count/sum/min/max and presence; checks retained versus fresh action; sweeps
all valid ranges and cardinalities; and observes actual collaborator call
arguments, modes, underlying capability labels and controlled failures.
Empty aggregate extrema are zero by the typed C contract. The sixteen-row
maximum bounds the unsigned sum to 1600. No hardware speed claim follows.

The separate starter and reference share an independent caller. The ordinary
learner command links all ten selected learner modules. The test-only
observer compiles the chosen column implementation once and does not expose
a new production interface. The explicit reference preserves compiled
x86-64 SSE2 capability checking; the learner may use portable C. The
ten-checkpoint guest journey verifies restored source digests and actual
independent contracts, not a hidden reference. Exact predecessor inventory:
[checkpoint-10 delta](tinydb-analytics-delta.json).

## Checkpoint 11 — typed operators (provisional F1 dependency)

The learner keeps all ten completed modules and edits only operators.c for
this checkpoint. The typed selection invokes actual db_app_range or
db_app_analytics and copies full ordered rows; AUTO estimates first
candidate count, not time. Both range phase and analytics status remain
distinct. The three joins retain exact Cartesian equal-score multiplicity;
hash-chain collisions require actual score equality. The independent
caller tests complete fields, canonical pairs, real collaborator calls,
wrong-result controls and byte-preserved unpublished outputs. Separate
reference builds do not modify learner files.

The current browser regression exercises all seven actual inline examples
and transfer edits, checkpoint disclosure on phone/tablet CSS viewports,
actual operators.c source loading and download, and the saved-offline
practice draft. The full current-version offline guest restore is wired to
all eleven module identities and contracts; actual emulated execution
remains mandatory after final accepted-base integration. No physical
hardware or epic-completion claim.

## Checkpoints 12–13 — staged typed transactions and bounded copied owner (provisional F2 dependency)

Retain the actual eleven preceding learner modules. A portable staged C17 transaction publishes one complete candidate and increments its generation once; rejection preserves the previous rows and output. An owned copy is independent, not concurrent hardware atomicity or durable storage. The POSIX coordinator serializes one writer, counts all reserved requests and uncollected replies, and keeps unique ticket identity distinct from successful generation. It joins immutable disjoint column work before reading and combining complete results; the ordinary path handles fewer than eight rows. Learners edit their own transaction.c and coordinator.c, with reference-linked worked comparisons explicitly separated. Exact native contract and negative controls verify copied request/reply, saturation, ordered publication, lifecycle, joined masks/row identities/aggregates, and failure preservation; the browser checks independent transfer state and draft/export without launching a guest. [Exact provisional capstone delta](tinydb-f3-delta.json). Full accepted-base guest and platform gates remain required; no physical speed, production isolation or durability claim.

## Checkpoint 16 — bounded local byte-framed service (provisional F4 dependency)

The learner retains all fifteen previous actual modules and implements service.c. Keep portable framing, existing parser, copied typed journal-owner admission, actual committed result, copied snapshot SELECT and independently delivered response distinct. The comparison uses only local socketpair or OS-assigned IPv4 loopback endpoints. Finite frame/connection bounds and explicit ownership are part of the contract; a failed or partial reply does not prove rollback or permission to retry. The linked earlier E2.4 and E3 stream/nonblocking/loopback readings are now present in this provisional registry. Exact native original/edit and negative controls, actual local byte/owner tests and web-only source transfer are separate evidence from future exact cumulative guest/platform/accepted-base review. [Exact provisional checkpoint-16 delta](tinydb-f5-delta.json). No production network, authentication, durability or physical speed claim.
