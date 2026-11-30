# TinyDB — checkpoint 3: portable save and load

Complete the owned table and INSERT/SELECT checkpoints first. Keep table.c
and query.c in this same directory. Add only persistence.c; the earlier
modules and callers remain in use. Chapter 25 teaches a separate fixed-width
TDB1 file and pager. This checkpoint defines its own small variable-length
TDB3 format; neither file is interchangeable with the other.

## Exact version 1 file format

Use eight-bit bytes and uint32_t on the supported C17 targets. Interpret
the fields explicitly. No struct padding, pointers, or native object byte
order belongs in the file.

| Field | Bytes | Meaning |
| --- | --- | --- |
| Magic | 4 | 54 44 42 33 hexadecimal |
| Version | 1 | 01 hexadecimal |
| Count | 1 | 0 through 16 |
| Each row ID | 4 | unsigned big-endian, 1 through min(INT_MAX, UINT32_MAX) |
| Each row score | 1 | 0 through 100 |
| Each row name length | 1 | 1 through 31, in bytes |
| Each row name | length | nonzero bytes, no encoded terminator |

Rows appear in table insertion order. No duplicate IDs, embedded NUL in the
name, missing bytes, extra bytes, or unknown version are accepted. Encoding
does not require UTF-8 validation: a table name is a byte string within the
existing domain; the query grammar still accepts only its specified names.
Append a terminating NUL in C memory after reading the validated length.

## Predict and inspect before coding

For a single row (258, Lin, 10), predict all 15 bytes. Use a fresh scratch
directory in a Linux terminal to inspect a valid fixture without reading or
changing your project files:

```sh
scratch=$(mktemp -d)
printf '\124\104\102\063\001\001\000\000\001\002\012\003Lin' > "$scratch/row.tdb"
od -An -tx1 "$scratch/row.tdb"
```

Expected bytes: 54 44 42 33 01 01 00 00 01 02 0a 03 4c 69 6e.
The first six bytes are the header; the following six start a row.
For an independent prediction, encode ID 513, score 42 and a two-byte
name Bo. What should the next eight bytes be? If the last name byte is
missing, what happens to an already populated destination? Check the
capstone prediction before writing your own extra caller.

## Implement the contract

Read persistence.h. Save validates the table and representable fields
before opening the destination with wb. The file may be created or
truncated by that open. Write fixed byte fields and exactly the declared
name length, check each fwrite and the final fclose. FILE_OK means the
C stream accepted the output and closed successfully. The C library can
buffer writes and the operating system can buffer file data. Successful
write and close do not establish physical durability. A failed save may
leave partial bytes; this is not a transaction or crash-recovery protocol.

Load opens rb and builds a temporary initialized DbTable using db_insert.
Check each exact read, distinguish a read error from premature EOF, validate
all fields and name length before copying bytes, reject duplicate IDs,
require EOF after the last row and check fclose. Replace the destination
only after all of these checks succeed. Every failed load preserves its
logical rows and count. Compare named fields, never struct padding.

FILE_INVALID is a null or empty argument or an unencodable save input.
FILE_FORMAT is invalid or incomplete encoded content; FILE_IO is an
open, read, write or close failure. If close fails, return FILE_IO even
if another error was detected. No new SQL syntax is introduced.

From the prepared repository root, run the existing and new tests:

```sh
make project PROJECT=tinydb
make project PROJECT=tinydb-query
make project PROJECT=tinydb-persistence
```

The original persistence starter compiles and fails its first save check.
Implement TODOs in persistence.c, keeping the independent caller unchanged.
The final success line begins PASS TinyDB checkpoint 3. It exercises
empty and populated roundtrips, exact independent bytes, all truncated
prefixes, bad fields, duplicate IDs, trailing bytes, unchanged destination,
full capacity and maximum name length. On targets that can represent ID
0x01020304 as int, a separate save and load fixture checks all four ID bytes.
The save caller deliberately constructs malformed table objects (unlike normal
db_insert usage): duplicate IDs, invalid scores, empty and fully nonterminated
names, invalid count and zero ID. Every rejection must preserve the original
file bytes; do not open a file for truncating output before validating. On Linux it checks actual stream
errors using a missing path, directory read and the system's /dev/full if
available, including buffered close and unbuffered write failures.
The tests create only disposable scratch files. They do not simulate a
power interruption. After your attempt, compare the separate reference:

```sh
make project PROJECT=tinydb-persistence REFERENCE=1
```

This compiles all three separate reference modules and never replaces
learner source. Use SANITIZE=1 on supported native hosts for executed-path
memory/undefined-behavior checks.

## Preserve learner work

In Browser Linux use nano native/projects/tinydb/persistence.c. Ctrl+O,
Enter saves and Ctrl+X exits. The C compiler runs in the emulated Linux
guest; the inline Wasm runner has temporary files per run, and the bundled
command-workspace TinyDB is a separate implementation.

Before stopping, export the entire work archive and verify the download.
Separately export your three learner modules before changing course versions:

```sh
export_file ~/work/c-foundry/native/projects/tinydb/table.c
export_file ~/work/c-foundry/native/projects/tinydb/query.c
export_file ~/work/c-foundry/native/projects/tinydb/persistence.c
```

If using an existing guest from an earlier course version, keep the prior
modules and export your work first. Use a fresh prepared guest for the new
bundle. For the intended course snapshot, restore the complete archive
only into a fresh session of that version using the setup guide. To migrate
to a newer prepared bundle, upload the intended modules separately under
their exact names, inspect each upload and destination and restore only
over untouched starters with confirmation:

```sh
cp -i ~/table.c ~/work/c-foundry/native/projects/tinydb/table.c
cp -i ~/query.c ~/work/c-foundry/native/projects/tinydb/query.c
cp -i ~/persistence.c ~/work/c-foundry/native/projects/tinydb/persistence.c
```

If the third module did not yet exist in your earlier work, keep the
new persistence starter. If the destination already contains edits, stop
and reconcile them yourself. Verify each actual module and rerun all three
project checks. Never unpack the original course archive over learner work
or replace newer tools with an old snapshot. Keep all backups until recovery
is verified.
