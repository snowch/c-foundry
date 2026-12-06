# F2 typed operators — exact merged F1-dependent evidence

Refs #13, F2 prepared specification. Exact F1 predecessor is actual main
`51a20d2a5e93568b67afb6371b952e1160b09f47` (merged #155), tree-identical
to the reviewed F1 head d4d4565. Current navigation and source/export
inventories are reanchored. F2 independent review, full hosted gates and
separate publication verification remain mandatory.

Seven readings progress from typed ID/score conjunction, actual first
predicate composition and bounded estimates to nested, sorted-run merge and
four-bucket hash joins, then controlled work. The three joined paths operate on
the same real app actions and return canonical full pair identities. No SQL
grammar expansion. Explicit status domains and output preservation remain
part of the public contract. The independent caller walks original table
rows and pairs, not the production selection or join. Test-only forwarding
adapters compile actual selected app and analytics source (no hidden reference).

The collision fixture deliberately maps scores 80,84,88,100 to bucket zero:
16 candidate equality probes, five build rows, four exact matches. A same-bucket
80/88 does not match. Full 16x16 repeated scores emit all 256 pairs. Hash
workspace is 4+16 index slots, excluding selected rows and output. Counters
represent different operations and omit some costs.

## Native host measurement (not an emulator or physical hardware claim)

Actual disposable reference benchmark executed with GCC 14.2.0 Debian
14.2.0-19, target x86_64-linux-gnu; `-std=c17 -Wall -Wextra -Wpedantic
-Werror -O2`, separate translation units, no LTO. Linux 6.18.64 x86_64
container, reported AMD EPYC 9V45 96-Core Processor under KVM full virtualization,
5 visible logical CPUs and cgroup quota 400000/100000 (4 CPU equivalents),
not an isolated physical core. Other work was active; no pinning or frequency
control. `sizeof(DbRow)=40`, CLOCKS_PER_SEC=1000000, actual process CPU
clock, not wall time or hardware counters.

Actual data: both tables have 4,8,16 rows with descending positive IDs
(right offset 100), scores either (i modulo 4)*25 or all 50, inclusive
score [25,75], ID full. Every selected full row and exact expected pair
verified before timing; 1000 repetitions per action, three trials with
rotating join method order and alternating forced selection order.
Fixture setup timed separately; full actions include preparation, validation,
packing/indexing or analytics, copying, sorting and result publication; separate
two-selection sample is not subtracted. No cache/bandwidth inference.

Actual 16-per-side output (process CPU seconds per 1,000 whole actions):
- evenly distributed score fixture: selected 12/12, 48 pairs, nested 144
  equality comparisons, merge 3 run heads + 58 row-sort + 335 pair-sort,
  hash 12 build rows + 48 candidate probes + 116 pair-sort comparisons,
  160 index-array bytes. Trial ranges: nested 0.000949–0.000974 s, merge
  0.001180–0.001309 s, hash 0.001018–0.001064 s.
- skewed score fixture: selected 16/16, 256 pairs, nested 256, merge
  1 run head + 30 row-sort + 255 pair-sort, hash 16 build rows + 256 probes
  + 2160 pair-sort, 160 index-array bytes. Trial ranges: nested
  0.001112–0.001165 s, merge 0.001407–0.001475 s, hash 0.003301–0.003541 s.
  Forced ID action range 0.002530–0.002776 s and score action
  0.000465–0.000498 s.

These small, virtualization-sensitive CPU-time samples are descriptive,
not a speedup, scaling result, cache measurement, guarantee or performance
gate. Setup sometimes measured zero ticks; 16 fixed rows are too small to
support physical claims. Repetition uses same bounded inputs, not a large
working set. Raw actual output retained in local handoff evidence; a new
accepted-base independent review and comprehensive native/guest/offline gates
are mandatory. No actual emulated F2 guest launched during local preparation.

## Transfer and prerequisite correction

Each of the seven readings asks a three-choice concrete transfer question
with varied correct positions. The persisted operator transfer marker is
separate from lesson completion, drafts, practice marks and prior columnar
transfer evidence. A wrong choice records no successful transfer; a correct
choice synchronizes marker status across tabs without overwriting the other
tab's independent feedback or selected answer. Reload and current offline
navigation retain the marker. The authored sequence links directly to the
actual checkpoint 10 and composed-analytics contract, richer-query
prerequisites and correctness-before-timing lesson.

The candidate sets table explicitly labels direct oracle storage order
rather than the actual range action's sorted output. The final reading
displays observed reference counts as an editable constant model; changing
those constants does not measure actual work. Actual native project/benchmark
actions independently compute the relevant results and counts.


## Practice: learner project versus inline warm-up

Both typed-operator practice pages separate the inline draft from the actual
cumulative checkpoint 11 implementation. The inline selection draft is the
lesson-3 estimator; the lesson-1 full-row oracle is linked independently.
The inline join draft is the lesson-4 constant-display model, not measured
work or an implementation of joins. Each practice links to the real
checkpoint and opens the Browser Linux learner command with
`native/projects/tinydb/operators.c` selected, retaining the previous ten
learner modules. The selection practice begins the implementation; the whole
contract is expected to fail until the joins are also implemented. The join
practice continues the same learner file and checks both selection orders and
all three joins with the independent caller. The practice browser test
verifies keyboard navigation and return context, responsive light/dark
layouts, independent draft retention, and the same actual learner source
selected from either practice even after offline reload; it does not claim
a running guest. The Part 11 hub has 31 reading routes, including all seven
typed-operator readings, and retains the existing copied-column first route
and checkpoint-9 primary entry.
