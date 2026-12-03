# Native performance experiment (optional elapsed measurement)

The same initialized flat allocation is scanned in row, column and bounded
16×32 tile order. A distinct kernel translation unit is compiled separately
without LTO, and every result and visit count is consumed and checked.
Allocation, initialization, warm-up and output happen outside each timed
interval. The public kernel contract requires an initialized array of the
declared extent; the driver validates dimensions and allocation before use.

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
checksum and visits, all trials and order. A zero interval is valid but does
not establish a rate. Do not compare performance on incorrect output, ignore
slow samples, or claim a cache miss count or guaranteed speedup from a listing.
