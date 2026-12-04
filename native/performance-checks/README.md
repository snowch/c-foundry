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
