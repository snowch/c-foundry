# Controlled future-deadline admission

From the native Linux repository root:

```sh
python3 tools/check_admission.py --compiler gcc
python3 tools/check_admission.py --compiler clang
python3 tools/check_admission.py --compiler gcc --sanitize
```

Compile the actual Chapter 39.3 admission and queue source separately from the
test driver. In this test-only build, a wrapper around the real
pthread_cond_timedwait posts a semaphore while the queue lock is held. The
coordinator waits for that signal; its closure or dequeue must acquire the
same lock after the wait releases it. No sleep or assumed thread order.

Fill the queue, give the worker a future CLOCK_REALTIME deadline, and either
close it or remove one item to create space. Verify CLOSED or ADMITTED,
respectively, all original FIFO values and the new admitted value only when
space was made, and unchanged empty output. At capacities 4, 2 and 1, repeat
each outcome fifty times. The deadline bounds the wait; this is not an elapsed
time measurement or a guarantee against real-time clock changes. A timeout
or failure in this controlled test is a failed check, not proof of a cause.

The runner also executes an isolated injected-error mode. The test-only wrapper
returns EINVAL directly, without calling POSIX with invalid arguments. The real
admission code must report that non-timeout status and terminate the demonstration
with status 1, not treat it as a timeout or continue. Ordinary successful wakes
return zero and recheck the predicate.
