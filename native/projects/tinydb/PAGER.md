# TinyDB — checkpoint 4: bounded packed pages

Complete table, query and TDB3 persistence first. Continue in the same
directory with your own table.c, query.c and persistence.c. This checkpoint
adds pager.c and its independent caller. The actual caller parses and
executes INSERTs, saves through TDB3, loads into a logical table, then packs
that loaded table into pages. It recovers the same named fields and order.
The TDB3 portable file remains the save/load format.

## In-memory encoding

A DbPager owns up to 16 active DbPage values (one per row at most), with
zero-based page IDs. Empty table means zero pages. Each active page has
exactly 64 encoded bytes, including its directory. A DbPage on its own is
initialized with all 64 bytes zero. No pager cache or backing file is
implemented. A database page is the chosen logical grouping of bytes, not
an OS virtual-memory page or CPU cache line. The original Chapter 26
examples have 64 payload bytes plus separate directory metadata and model
deletion, compaction, and deterministic cache eviction separately.

| Field | Bytes |
| --- | --- |
| Offset 0 | count of live slots (0 for a fresh empty page) |
| Each slot directory entry | one offset byte, one record length byte |
| Each payload | four big-endian ID bytes, score byte, name length byte, nonzero name bytes |

IDs must be positive, representable as int and uint32_t; score 0–100;
name 1–31 bytes. No duplicate IDs within a page or packed table.
Append payload from the high end toward the directory. Slots are zero-based
in insertion order; slot k has directory bytes 1+2*k and 2+2*k. With n slots
the directory ends at 1+2*n (exclusive). Each record occupies a contiguous
half-open interval [offset, offset+length), with slot zero ending at 64 and
each later record ending where the preceding record starts. No overlap or
gap between records. A free region between directory and payload is allowed;
its bytes are ignored. Count, offsets, and length must be validated before
reading encoded row fields; the record's length must equal six plus its
name byte count. Reject malformed or noncanonical layouts, active empty
pages, excess page/row counts and duplicate IDs. Unused pages are ignored.

## Predict and inspect

For first name length 31 and second length 16, record lengths are 37 and 22.
Predict whether both fit. Run the supplied caller after your own attempt
and compare its independent 64-byte fixture. Its directory bytes are
02 1b 25 05 16. Slot 0 points to offset 27 length 37; slot 1 points to
offset 5 length 22. Payload uses 59 bytes and the directory uses 5:
exactly 64 bytes. Increasing the second name length to 17 needs one more
byte, so a valid row returns PAGER_FULL on the first page and packing opens
the next page.

For a later page ID 1 and slot 0 with a one-byte name, offset 57 is its
page-relative payload start. The logical byte offset is 1*64+57=121.
The caller independently verifies the first two offsets and the second
page lookup. This offset refers to the encoded page sequence, not a raw
C struct address or a durable file offset.

For novel transfer, assume page ID 2 is active and has two rows with names
of lengths 10 and 20. Predict both record lengths, offsets, free bytes and
the logical offset of page 2 slot 1. Compare the capstone answer. Why
would treating slot 1 as a byte offset select the directory instead?

## Implement the contract

Read pager.h. db_page_add validates the input row and existing page before
writing. PAGER_INVALID means an invalid row, page, snapshot or locator;
PAGER_FULL means a valid row cannot fit in the available page space or
bounded page capacity. Both leave output and existing bytes unchanged.
Appending never moves an earlier payload, and the returned slot identifies
that record for this page's lifetime. db_pack_pages builds a separate
temporary snapshot, allocating the next initialized page when necessary,
preserves order, and replaces its destination only after complete success.
db_unpack_pages validates and decodes into a temporary logical table with the
existing db_insert, then commits all rows. db_pager_get validates the
whole snapshot and locator, returns a separate copy and logical byte offset.
Failures leave both outputs unchanged. Locator identity is for one packed
snapshot; repacking may assign different page and slot numbers. No deletion,
slot reuse or compaction is offered by this immutable packed snapshot API.
Earlier chapter compaction examples preserve live slot identity in their own
mutable page model. Do not retain a pointer into a future evictable buffer.

From the prepared repository root:

```sh
make project PROJECT=tinydb
make project PROJECT=tinydb-query
make project PROJECT=tinydb-persistence
make project PROJECT=tinydb-pager
```

The untouched pager starter compiles and fails its empty pack check. Edit
pager.c, leaving your three completed modules and the caller intact.
The final line starts PASS TinyDB checkpoint 4. The independent caller
tests empty, one and multiple pages, exact-fit/one-byte-over, max table and
page capacity, seven short records filling one page, independent byte fixtures
(including all four ID bytes when representable and high-bit name bytes), page/slot offsets and copied
row ownership. Negative metadata/locator and row cases preserve the
destination or output. These are selected contract cases, not a complete
proof. After your attempt compare the separate four-module reference:

```sh
make project PROJECT=tinydb-pager REFERENCE=1
```

The runner uses all four student modules, or all four separate references.
It builds and tests in scratch locations, leaving your source untouched.
On supported native toolchains add SANITIZE=1 to check executed paths.
Browser Linux uses its emulated guest compiler; the inline Wasm runner and
the bundled command-workspace TinyDB are separate. No new page file format,
cache timing, writeback or crash durability is claimed.

## Keep all four modules

In Browser Linux, edit native/projects/tinydb/pager.c with nano. Ctrl+O,
Enter saves and Ctrl+X exits. Export the whole work archive before stopping
and verify the download. Separately export each module:

```sh
export_file ~/work/c-foundry/native/projects/tinydb/table.c
export_file ~/work/c-foundry/native/projects/tinydb/query.c
export_file ~/work/c-foundry/native/projects/tinydb/persistence.c
export_file ~/work/c-foundry/native/projects/tinydb/pager.c
```

For a same-version archive, restore only to a fresh guest. To migrate to a
newer prepared bundle, upload intended modules under exact names, inspect
each upload and destination, keep the new pager starter if it did not exist
before, and copy only to untouched starters with confirmation:

```sh
cp -i ~/table.c ~/work/c-foundry/native/projects/tinydb/table.c
cp -i ~/query.c ~/work/c-foundry/native/projects/tinydb/query.c
cp -i ~/persistence.c ~/work/c-foundry/native/projects/tinydb/persistence.c
cp -i ~/pager.c ~/work/c-foundry/native/projects/tinydb/pager.c
```

If destination has edits, stop and reconcile them. Verify all actual files
and rerun the four contracts. Keep backups until verification. Do not unpack
the original bundle over learner files or replace new tests with an old
snapshot. Reading marks and inline drafts are not guest backups.
