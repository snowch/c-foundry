# Checkpoint 16: bounded local stream service over the actual owner

Retain your own fifteen earlier edited modules. This checkpoint adds one
module, `service.c`, with a portable C17 codec and optional actual POSIX
loopback-only transport. It requires the real F4 `DB_COORDINATOR_JOURNAL`
mode of the same F3 queue/lock/worker. Do not create a second table, parse
a second SQL grammar, or apply an INSERT directly to a live table.

## Wire contract

On supported codec targets CHAR_BIT is 8 and uint32_t exists. Two length octets (big-endian) then 1..128 payload bytes. The payload is one
complete statement in QUERY.md, without a wire NUL. Arbitrary extra spaces
can make an otherwise grammatical statement exceed the transport bound.
The fixed decoder copies at most one complete frame, reports the consumed
count even for a partial input, and stops at the frame boundary. Caller
feeds remaining bytes separately. Zero/oversize length closes the stream,
no speculative resynchronization. At EOF distinguish no pending bytes
from partial header/payload. Complete malformed SQL or an embedded NUL
receives INVALID and never invokes the table mutation.

Predict these literal request/response pairs from empty generation0:

| Request payload | Header | Response (hex) |
| --- | --- | --- |
| `INSERT INTO people VALUES (8, 'Lin', 10);` | 00 29 | 00 01 00 |
| `SELECT * FROM people WHERE id = 8;` | 00 22 | 00 0a 01 00 00 00 08 0a 03 4c 69 6e |
| `INSERT INTO people VALUES (8, 'Bo', 20);` | 00 28 | 00 01 03 |
| `SELECT * FROM people WHERE id = 17;` | 00 23 | 00 01 05 |

Codes are explicit wire bytes: 00 INSERT_OK, 01 SELECT_OK, 02 INVALID,
03 DUPLICATE, 04 DB_FULL, 05 NOT_FOUND, 06 BUSY, 07 ERROR. Only SELECT_OK
has a row: four-octet big-endian positive representable ID, score 0..100,
name length 1..31 and copied nonzero name bytes. No padding or native enum
representation. Decode exact length before publishing the caller's output.

Actual parser validates the bounded copied string. INSERT creates one
typed transaction, offers to F4's reserved queue, collects its actual
journal reply; full queue, retention/log/ticket pressure produces BUSY,
actual full existing table produces DB_FULL. SELECT uses existing query
execution on one complete copied snapshot; no unsynchronized live pointer.
The first INSERT is the only success generation: generation1, row
(8,Lin,10), one complete TDL1 transaction; the other requests do not
change generation/log.

## Local POSIX service and graceful stop

The caller establishes only connected AF_UNIX local streams or IPv4
127.0.0.1 loopback streams (both endpoints checked); for the actual TCP
comparison bind a local isolated listener to port zero with checked POSIX
`inet_pton(AF_INET, "127.0.0.1", ...)`, inspect its assigned port and actual
loopback address, connect to that known endpoint, accept after bounded
readiness, and close the listener. This library does not connect to arbitrary
endpoints.
No exposed interface, network scanning, public service or protocol-wide
security claim. The caller starts one journal owner before handing the
service one or two distinct owned connected stream descriptors (no aliases
or simultaneous use of those descriptors by other threads). Validation
failure transfers none; accepted descriptors are consumed and closed even
if thread creation fails. Each worker reads at most four complete requests,
with a monotonic absolute socket-I/O deadline, nonblocking readiness and
offset advancement, clean EOF/partial frame status. The bounded worker/job
count and actual four reserved queue slots are separate limits. Each worker
waits for its own copied journal reply; this logical owner wait is not an
OS scheduling or wall-clock guarantee. No forced cancellation. Unexpected owner-lock/collection failure after admission may leave a ticket or outcome unresolved: WIRE_ERROR is not rollback proof. The owner controller must resolve the uncertain lifecycle rather than destroy a possibly live owner. The ordinary valid lifecycle is tested separately. Workers
block SIGPIPE in their own thread only; no global signal disposition change.

After the finite client workers have joined, close admission to the actual
owner, allow its worker to drain, collect any outstanding admitted replies,
join and only then destroy. This is cooperative finite local shutdown, not
an indefinitely accepting daemon. The small worked standalone programs exit immediately on exceptional setup or I/O failure, so process exit reclaims their descriptors; this is not explicit cleanup on every error path. The library itself explicitly closes accepted descriptors. The caller owns the owner lifetime; the
service consumes only accepted connected descriptors. The independent
socketpair and loopback caller checks real partial byte transfers, full
literal responses, capacity, actual journal copy/replay and checked
checkpoint. A valid INSERT with partial/failed output transfer still
commits; client receives no complete acknowledgement and outcome is
unknown. Never automatically retry/roll back or claim exactly-once
network delivery. Explicitly observe a later SELECT instead.

## Build and recover

```sh
make project PROJECT=tinydb-service
make project PROJECT=tinydb-service REFERENCE=1
python3 tools/check_tinydb_f5.py --compiler gcc
```

Ordinary first command intentionally fails while your source is unfinished.
Read `service.h` and the independent `service-tests.c`; retain every prior
implementation. Separate REFERENCE=1 never overwrites your work. The
portable codec can be compiled without POSIX support from your source:

```sh
cc -std=c17 -Wall -Wextra -Wpedantic -Werror -I native/projects/tinydb \
  native/projects/tinydb/service.c native/projects/tinydb/service-tests.c -o codec
./codec
```

Edit the INSERT score10→11, predict changed SELECT bytes (score byte 0b)
and update an independent new fixture; the original tests stay unchanged.
A native wrong-result checker deliberately rejects changed response fields,
status mapping, incomplete EOF and incorrect response accounting.

Use actual checked F4 checkpoint from the closed/drained/joined owner and
restart from the verified TDB3 base; generation is supplied owner metadata,
not encoded in the file. No physical durability, TLS/authentication,
production safety, performance or remote-commit guarantee. Export
`service.c` and the full sixteen-module archive; import in a separate
fresh guest and rerun every ordinary checkpoint using your own sources.
