# TinyDB checkpoint 7 — replay complete transactions

Keep your six earlier modules in this directory. Add your implementation
in `recovery.c`. The independent caller links your table, query, persistence,
pager, index, planner and recovery modules and reads a literal fixture.

## Predict the visible table

Start with the immutable TDB3 base (1, Ada, 90), (7, Lin, 80). The independent
caller builds the following TDL1 byte stream. Each offset denotes the first
byte after the preceding record.

| End offset | Record |
| ---: | --- |
| 4 | TDL1 header |
| 7 | BEGIN transaction 1 |
| 19 | UPDATE ID 1 to Ada, 91 |
| 31 | INSERT ID 42, Eve, 70 |
| 34 | COMMIT transaction 1 |
| 37 | BEGIN transaction 2 |
| 44 | DELETE ID 7 |
| 47 | COMMIT transaction 2 |

Predict the rows, tail status, complete commit count and stop offset at
lengths 30, 34, 44 and 46 before you run. Which parts of the stream have
become visible at each point? Then design a separate committed DELETE of
ID 1 and UPDATE of ID 7. Write its bytes independently and predict the
resulting single row.

## Byte and state contract

A log is at most 4096 bytes on supported eight-bit-byte C17 targets. Start
with bytes `54 44 4c 31` in hexadecimal. Every record starts with one opcode
and a two-byte little-endian, nonzero transaction ID. Opcodes are BEGIN 1,
INSERT 2, UPDATE 3, DELETE 4 and COMMIT 5.

An operation also has a four-byte little-endian ID representable as a
positive C int. INSERT and UPDATE then carry a score byte (0–100),
a name-length byte (1–31) and that many nonzero name bytes. Add a NUL
terminator only after copying the bounded name into C storage. DELETE
ends after its row ID. BEGIN and COMMIT end after their transaction IDs.
Native struct bytes do not appear in either format. TDB3 IDs use big
endian. TDL1 IDs use little endian.

- BEGIN requires no active transaction and a strictly larger ID than the
  preceding committed transaction. Copy the committed table into the
  active transaction's working table.
- Operations act on that working table and require its active transaction
  ID. Delegate to the existing table functions. A duplicate ID, full
  table, missing row or other rejected operation makes the log invalid.
- COMMIT with the active ID advances the temporary committed table.
- After reading all bytes following the complete header, report OK if no
  transaction is active. With an active transaction and no truncated
  record, report OPEN_TAIL. A partial final record reports SHORT_TAIL and
  its start offset. Both tail statuses publish only complete commits.
- A missing/invalid header, unsupported record or invalid operation
  preserves the caller's destination and metadata. Distinguish base I/O
  and base format errors through `db_load`. Check remaining bytes before
  reading and validate numeric fields before narrowing. Never write the
  base file during replay.

This caller supplies bytes already in memory. A simulated short tail tests
the replay policy. It makes no claim about actual filesystem or device
durability. The Chapter 29 POSIX sync/readback exercise covers a different
boundary. If a commit changes a snapshot, build a new pager, index and plan.
The old plan must reject the changed snapshot and preserve its outputs.

Run from the prepared C Foundry root:

```sh
make project PROJECT=tinydb-recovery
make project PROJECT=tinydb-recovery REFERENCE=1
```

Use the reference command in a separate run to compare behavior. The first
command compiles only your seven learner modules. It must fail while any
required implementation is unfinished and pass after your implementation
satisfies the independent caller. Repeat the student run with `CC=clang`
where available. Keep your edited files and restore your archive into a
separate fresh workspace before checking the recovery command again.
