# D2 native evidence adapters
Run python3 tools/check_performance_d2.py --compiler gcc (or clang) for
strict portable C original/edit samples and the independent model oracle.
On an actual supported POSIX host add --threads: create separate local and
shared-lock worker candidates on the same deterministic sequence, check
each range, sum, visit count and complete result. The lock version also
accumulates each value within the mutex; this extra synchronized work and
final local reduction represent two implementations of the same result,
not equal instruction counts. An injected partial start joins successful
workers first and does not publish incomplete results. Real create failures
also join already started workers, while an unrecoverable mutex/join
failure terminates this disposable test process before stack storage can
be abandoned while a worker is still using it.

Optional --measure-threads on a native POSIX host records every elapsed
sample, median/range, actual compiler/target/flags and host. The interval
covers the whole thread lifecycle, including mutex initialization,
creation and joins, not just the kernel. Alternating order balances some
position effects, not all; this small experiment has no separate warm-up,
and machine state and scheduling may dominate. Never interpret emulator
time as physical CPU measurements. No timing threshold is an acceptance
criterion. NUMA placement, line sharing and physical parallelism require
actual supported topology/placement evidence and are not inferred here.

Optional --counters on a native Linux host uses perf stat on the verified
portable child process only, without changing permissions. Record actual
tool version, selected instructions/cycles, raw event availability and
running percentage, and nonzero/unsupported/permission failures. Process
wide counts include startup and output, not an isolated kernel. Events
may be scaled when multiplexed; do not compute IPC from absent values.
The browser fixtures explicitly model ratios, stack samples, and logical
payload octets; no fabricated hardware readings or physical timings.
