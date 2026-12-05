# Optional actual native prefetch comparison (provisional)

Owner #13 residual: preserve the logical look-ahead model, then distinguish
it from a compiled advisory instruction. This package is layered on exact
provisional predecessor 2739d6e647c8d4d0f2ade38af5043f14c3102ec0; not on
accepted main. Re-anchor with independently verified accepted predecessors,
comprehensive exact-head browser/native/guest checks and publication before
claiming acceptance.

## Author verification (2026-12-05 UTC)

Actual cloud Linux 6.18.64 x86-64 host, visible CPU model AMD EPYC 9V45 96-Core
Processor, glibc 2.41. This is a provisioned virtual environment; physical
hardware topology, thermal conditions and counters are unverified. No
processor-cache, bus-bandwidth or guaranteed speedup claim.

Two compiler targets built the same kernel with the same flags
`-std=c17 -O2 -Wall -Wextra -Wpedantic -Werror` and separate objects (no LTO).
GCC Debian 14.2.0-19 x86_64-linux-gnu and Clang Debian 19.1.7 (3+b1)
x86_64-pc-linux-gnu each emitted a recognized advisory prefetch instruction
in the explicit hint variant, absent in the no-hint variant; actual linked
GNU objdump evidence also passed. Executables ran the exact-sized,
empty, distance-equal/larger, odd, edited, and boundary-contract cases.
Wrong-arithmetic variant rejected in both builds. Repeat from the repository:

```sh
python3 tools/check_prefetch.py --compiler gcc --measure --require-instruction --elements 1048576 --distance 32 --seed 5 --repetitions 6
python3 tools/check_prefetch.py --compiler clang --measure --require-instruction --elements 1048576 --distance 32 --seed 5 --repetitions 6
```

One run per compiler, six rotated trials, same initialized 4 MiB allocation,
32-element future distance, seed 5, checksum 50331405 and visits 1048576 in
every warm-up and trial. Optional CLOCK_MONOTONIC samples (ns), in trial
order per variant, allocation/warmup/reporting excluded:

| Compiler | Variant | Samples | Median | Range |
|---|---|---|---:|---|
| GCC | none | 429083, 233750, 233369, 956132, 662111, 1086787 | 545597.0 | 233369–1086787 |
| GCC | hint | 260630, 260450, 234141, 262113, 366078, 764585 | 261371.5 | 234141–764585 |
| Clang | none | 117005, 116474, 116214, 116194, 116084, 116164 | 116204.0 | 116084–117005 |
| Clang | hint | 460299, 271176, 377676, 270465, 293610, 400210 | 335643.0 | 270465–460299 |

These are observations on a busy shared virtual host, not comparative physical
claims; GCC ranges overlap; Clang can choose different loop instructions, so
neither comparison isolates one instruction's cost. No speed threshold. The
current browser guest is not a qualified physical target. Native count-only
coverage is included in the Part 10 make path; the required native x86-64 GCC/Clang gate sets PREFETCH_REQUIRE=1. Unsupported linked evidence is explicitly unqualified on other targets. Independent review found three safe mutants escaping the original check (distance cap removed, sum narrowed, hint removed); the follow-up adds invalid-distance and literal full-width probes and defined negative controls, and requires linked evidence on the supported host gate.

The current guide and course extension are covered by the exact original/
replacement delta ledger. Independent technical/learner evidence and actual
current-version offline integration remain pending.
