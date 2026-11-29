# Controlled checkpoint and replay boundaries

On a native Linux host with GCC or Clang and a linker supporting GNU --wrap:

```sh
python3 tools/check_checkpoint_protocol.py --compiler gcc
python3 tools/check_checkpoint_protocol.py --compiler clang
```

The replay driver calls the actual typed Chapter 42.1 function with independent
expected status, value, applied position, skipped and processed counts. Cases:
zero transaction ID, nested BEGIN, wrong transaction ID, a supplied checkpoint
inside a retained transaction (the suffix COMMIT cannot match a BEGIN),
last representable committed LSN and an invalid wrapped suffix. Replay trusts
the initial checkpoint and its skipped prefix; it cannot authenticate an
arbitrary checkpoint or a missing prefix.

The second driver links the actual Chapter 42.2 program with **test-only**
wrappers. Each run uses a new automatically created scratch directory; it
returns a known EIO at one boundary and otherwise calls the real syscall.
The old log, snapshot and temp bytes are inspected independently after the
program exits.

| Injected failure | Published name exists | Old WAL bytes | Temp exists |
|---|---:|---:|---:|
| Initial WAL sync | No | 7 | No |
| Temporary snapshot sync | No | 7 | Yes |
| Rename | No | 7 | Yes |
| Directory sync | Yes | 7 | No |
| Truncate | Yes | 7 | No |
| Final WAL sync | Yes | 0 | No |
| No failure | Yes | 0 | No |

The final-sync failure is not equivalent to an unchanged WAL: truncation
already returned success. Directory-sync failure does not establish durable
publication even when the name is currently visible. Each injected failure
must return status 1; ordinary success returns 0.

These are controlled failure **returns**, inspected on the live filesystem,
not actual process/power interruptions, actual device faults or a guarantee
of persisted bytes. No unrelated or learner database files are touched.
The regular Browser Linux exercise remains the independent fixture byte
checker, rather than this native-host linker-wrapper test.

The same checker runs the actual course launcher repeatedly inside a disposable
copy of the course. The first named fixture remains byte-identical, including
an unrelated sentinel file; the next retained run, edited value17 and
retained-log variant each create their own distinct directory. This checks
the real keeper path, not a manual cleanup instruction or actual power loss.
