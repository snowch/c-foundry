# Owned requests: transfer, rejection and cleanup

Run the separate serialized fixture from the repository root:

```sh
python3 tools/check_owned_requests.py --compiler gcc
python3 tools/check_owned_requests.py --compiler clang
python3 tools/check_owned_requests.py --compiler gcc --sanitize
```

A request is a live allocated object. A successful offer moves the pointer into
a slot and clears the caller's owning pointer. A full or closed rejection
leaves the caller's owning pointer unchanged. Taking a request moves ownership
from the slot to the consumer's empty owner variable; its copied reply contains
ID, status and state after the operation, not a pointer to the request. A
rejected execution still has to release its request. Closing does not discard
accepted requests. The fixture drains them and records a release count per ID
before each free, never reading an object after release. The caller releases
the closed-rejected request; the worker releases admitted requests. A cleanup
path also releases partially allocated or still queued objects if a check fails.

This is a bounded, single-owner model (not a replacement for the integer
pthread queue). All calls require a serialized owner or an external synchronization
protocol. IDs 1–4 and deltas 0–10 are fixture inputs; execution accepts only
positive deltas up to ten. The successful output is:

```text
transferred=1 full_retained=1 closed_retained=1 drained=1
replies=1:ok:5,2:reject:5,3:ok:12
released=1,1,1,1 exactly_once=1
```

A real recoverable worker failure needs a coordinator that closes and wakes
waiters, joins remaining accessing workers, then either accounts for and
replies to every retained request or transfers it to another owner. No owner
may release a transferred request twice. The original pthread examples
terminate on infrastructure errors rather than implementing that policy.
