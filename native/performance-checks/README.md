# Native performance experiment (optional elapsed measurement)

The same initialized flat allocation is scanned in row, column and bounded
16×32 tile order. A distinct kernel translation unit is compiled separately
without LTO, and every result and visit count is consumed and checked.
Allocation, initialization, warm-up and output happen outside each timed
interval. An independently compiled untimed variant defines PERF_TRACE to
observe the very same index visits; the ordinary and timed variants contain
no trace calls, buffers or trace computation. Literal 3×4 partial 2×3 tile
coordinates, an independently ranked 17×33 partial 16×32 tile fixture and
empty input establish order and once-only coverage. Row-for-column, wrong
tile order and duplicate/omission mutants preserve aggregate evidence on
constant values but fail the coordinate oracle. This is logical source
order, not proof of physical load order. The public kernel contract requires an initialized array of the
declared valid extent; the driver validates dimensions and allocation before use.
The kernel rejects overflowing extent multiplication and impossible uint64
accumulator bounds before visiting or publishing results. The latter runtime
comparison is compiled only when SIZE_MAX exceeds the safe element count
(4,294,967,297); all representable counts fit on a 32-bit size_t. The
independent contract driver checks output retention and a bounded guard-
omission control that exits at the first forbidden logical visit before a
load. The current guest executes the narrower branch under GCC and Clang.

From the repository root run `python3 tools/check_performance.py --compiler gcc`.
This runs the independent original/edited checks and count-only native harness;
repeat with Clang where available. On an actual native POSIX host,
`python3 tools/check_performance.py --compiler gcc --measure` also reports
monotonic-clock samples, resolution, median and range, with compiler version,
target, flags and host metadata. The optional clock adapter is compiled only
when explicitly requested. Browser Linux is emulated; do not interpret its
elapsed samples as measurements of physical native hardware. Inline C lessons
use fixed logical counts and synthetic timestamps, not hardware timing.

Valid dimensions are 0–2048 with at most one million elements; seed 0–96 and
1–21 repetitions. The checker validates the exact independent arithmetic
checksum and visits, all trials and order. The three run positions rotate; multiples of three
repetitions balance position counts, but finite samples, fixed warm-up
order and machine state may still bias results. A zero interval is valid but does
not establish a rate. Do not compare performance on incorrect output, ignore
slow samples, or claim a cache miss count or guaranteed speedup from a listing.

## Residual evidence-depth exercises

Run these commands from the root. The portable default checks synthetic
stack aggregation and a positive-duration rate contract without a clock.

```sh
python3 tools/check_performance_depth.py
python3 tools/check_performance_depth.py --compiler gcc --lto --evidence-dir /tmp/lto-evidence
python3 tools/check_performance_depth.py --sweep
python3 tools/check_performance_depth.py --sweep --measure --max-mib 64 --repetitions 6
python3 tools/check_performance_depth.py --profile --evidence-dir /tmp/profile-evidence
```

The LTO option first checks actual compiler/linker capability. For the same
separate kernel and caller, build at -O2 and then with -flto in both compilation
and linking. Both results must be after=17 stored=17 sum=10. Change the last
array element from 4 to 9 and predict sum=15; reject the unchanged expected
sum. A defined-result mutant repeats the third element and omits the
fourth; sum=9 must fail in both builds despite possible elimination.
Compare linked main and symbols, not just pre-link assembly. A missing
function symbol can suggest inlining or elimination; verify the linked
instructions. The compiler can retain calls or eliminate work; neither proves
elapsed benefit. The separate timed scan continues to avoid LTO.

The sweep uses the existing scan kernel with an explicit larger host admission
bound (up to 64 MiB, default 4 MiB), and starts at 4 KiB. Each square extent
has the same initialized data across all three scan orders, with seed 5
for bank zero and seed 6 for bank one. Where the total allocation fits the
requested cap, compare repeatedly scanning one allocation with alternating
between two disjoint initialized banks at identical dimensions and trial
counts. Every trial runs all three orders on the same selected bank and
rotates method positions; six repetitions balance both rotations. The
independent closed-form checksum and visit count verify every sample and
bank; an actual wrong-bank caller mutation must be rejected. The bank seeds
differ so this mutation cannot hide behind identical aggregate results.
Warm-ups are checked separately on every bank. The printed allocated bytes
are total footprint, useful bytes are per scan. Compare visible cache
topology reports if available, but do not assert cache residency.
Useful requested bytes per scan = elements times four octets; divide by
positive elapsed seconds only. This is not physical memory bus traffic.
A bounded look-ahead model on 16 elements with distance four has valid future
indices 4 through 15 only; indices 12–15 cannot form a valid look-ahead
address. A compiler prefetch hint, if supported, need not warm a cache or
improve elapsed time. This model does not issue prefetch instructions.

The synthetic seven-stack fixture keeps full parent paths, with inclusive
root=7, plan=2, execute=4 and distinct scan widths 2/7 and 3/7. Its textual tree is the accessible equivalent of flame width; horizontal
order is not chronology, heights represent stack depth, and sampling is not
exact call count. With --evidence-dir, the checker draws an actual SVG of
the synthetic counts, with full path/count titles and an independently
verified flame layout. This is a visual model, not a collected profile. Add one root > execute > emit sample: predict root=8, execute=5,
emit=2, scan widths 2/8 and 3/8. A supported Linux perf may optionally
capture actual user-process samples at the requested event/frequency. Check
collection diagnostics for lost records and inspect unresolved frame names
before attributing work; absent capability is an explicit skip. The adapter retains raw actual profiles and aggregates recognized complete
stack records by full path, with frame-pointer call graphs from a separately
compiled debug-symbol build. Function names are grouped by parent and DSO;
instruction offsets are not distinct functions. Unknown frame occurrences
are reported. With --evidence-dir accepted actual records get a separate
observed-sample SVG. An
unrecognized format, absent samples or possible loss is an explicit skip.
The result is a sampled profile, not a physical flame chart. Browser Linux and a VM are not physical-native performance evidence.

### Actual optional native hint versus no hint

On a supported GCC/Clang native host, download the course source bundle online
from Browser Linux without booting the guest, extract it and open a native
terminal at its root. Start with five elements, distance four, seed seven: only
index 0 has a valid look-ahead (index 4); predict sum 45 and five visits.
Then change one input, run the comparison and inspect the linked text files
with.linked.txt and without.linked.txt in a fresh evidence directory. This
separate small exercise uses the same source in both variants:

```sh
python3 tools/check_prefetch.py --compiler gcc --elements 257 --distance 32 --repetitions 2
python3 tools/check_prefetch.py --compiler gcc --measure --elements 1048576 --distance 32 --seed 5 --repetitions 6 --evidence-dir /tmp/foundry-prefetch
```

Read the complete `prefetch.c`, `prefetch.h` and `prefetch_driver.c`. Both
functions compile from the same kernel with identical optimization flags
and separate translation units. Only the explicit hint variant asks the
compiler to emit `__builtin_prefetch`. This GCC/Clang extension is not ISO C.
The guard `distance < n - i` ensures that the future pointer still refers
to an initialized object; it avoids integer overflow as well as an
out-of-range pointer. The hint is not a C read and does not guarantee
cache residency, a particular physical memory transaction, or lower elapsed
time. The optimizer can also choose different loop code in the two
variants, so the elapsed comparison does not isolate a single instruction.

The independent Python oracle uses complete 97-value periods plus a
remainder, checks every checksum and visit count, and rejects a
wrong-arithmetic variant. Predict the valid look-ahead positions for
five elements and distance four; then change `--elements` and
`--distance` to check boundary behavior, and change `--seed` to predict
an unfamiliar checksum. Exactly sized and empty allocations, equal and
larger distances, a null output, and both invalid extent and distance bounds are covered. A literal wide-sum case uses two UINT32_MAX values and one; it rejects a defined narrow-accumulator mutant, and a separate defined admission mutant must also fail.
When available, GNU objdump inspects the actual linked variant and
baseline, in addition to each compiler's assembly. On a qualified native
target add `--require-instruction` to reject missing instruction evidence.
The required native x86-64 GCC/Clang check enforces this flag; heterogeneous guest targets can exercise correctness but should not claim the instruction ran.

The optional monotonic intervals exclude allocation, input generation,
warmups and output. Both scans use the same allocation and rotate positions
(two or any even number of trials balances positions); the report includes
flags, target, host, exact samples, median and range. A VM or emulator is
not physical native cache evidence. Do not conclude that the hint is
always helpful, and do not report a physical cache miss count from
a listing or elapsed samples.
