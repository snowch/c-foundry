# Exact contention return-value checks

Native Linux host/CI with GCC or Clang and GNU-compatible linker wrapping:

```sh
python3 tools/check_contention.py --compiler gcc
python3 tools/check_contention.py --compiler clang
```

Compile the actual Chapter 51.1 example with strict shadow/initialization
diagnostics. Run the original workload and a temporary single-worker edit.
The latter has no ordinary competing worker: every ordinary try-lock succeeds
and the actual busy count must be zero; the separate controlled case still
observes exactly one EBUSY.

The test-only linker wrapper passes the first controlled try-lock to the real
POSIX call, then returns a known EINVAL for the first ordinary attempt without
calling POSIX with invalid objects. The actual example must report the status
and terminate unsuccessfully before reporting a completed ordinary workload.
This does not simulate corruption, kernel failure, or physical performance.
Normal Browser Linux learner commands remain the ordinary example with RUN_ONLY=1.
