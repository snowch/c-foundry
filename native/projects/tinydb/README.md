# TinyDB — checkpoint 1: owned in-memory rows

Keep this project directory for the later TinyDB checkpoints. This checkpoint
implements only a bounded C17 table; there is no parser, file format, index,
transaction, concurrent access, or network interface yet.

Prerequisites: [structures](https://snowch.github.io/c-foundry/#/chapter/structured-data),
[arrays](https://snowch.github.io/c-foundry/#/chapter/arrays-strings), and
[rows and in-memory tables](https://snowch.github.io/c-foundry/#/chapter/tables).

From the prepared repository root, run the starter before editing it:

```sh
make project PROJECT=tinydb
```

The untouched starter compiles but fails at the first successful insert check.
Read `native/projects/tinydb/table.h` for the contract; implement the TODOs in
`native/projects/tinydb/table.c`. Keep `tests.c` unchanged while working. Call db_init on a valid table object before the other C calls; they
require the initialized table; input strings must be accessible,
NUL-terminated strings; a non-null find output must be a separate caller-owned
row. Null input names and null find outputs are invalid. Positive IDs, 1–31
name bytes (excluding the terminator), and scores 0 through 100 are the accepted
domain. The table owns its inline copies, not the caller's input buffer. No
dynamic allocation is needed; rows exist only within the table's lifetime.
Reject invalid fields before duplicate IDs, then capacity for insert. Failed
operations change neither initialized logical rows nor the count nor any
caller output. Keep rows in insertion order; delete shifts the remaining
rows in order. Compare named fields, not padding bytes.

**Predict first:** Starting empty, insert (8, "Lin", 10), insert (3, "Sam", 20),
erase ID 8, then insert (8, "Lee", 30). What are the count, ID order, and the
copied result of finding ID 8? What happens to the result and table when a
find of ID 17 fails? Check your answers on the capstone page, then add your
own caller test in a separate scratch file if desired.

Run the checks after each change:

```sh
make project PROJECT=tinydb
```

The expected final line begins "PASS TinyDB checkpoint 1". Read the first
failure and trace the operation. Try changing the caller's input buffer and
the copied output after insertion/finding. The provided independent tests
cover those ownership boundaries, invalid and absent values, duplicate/full
precedence, updates, deletion order, unchanged logical state after failure,
and reuse. Passing these selected tests is not proof of total correctness.
Compare the separate reference only after your own attempt:

```sh
make project PROJECT=tinydb REFERENCE=1
```

This compiles `.reference/table.c` against the same tests and does not replace
your starter or edits. On a supported native host, additionally run
`make project PROJECT=tinydb SANITIZE=1` (or add REFERENCE=1 for the reference).
Sanitizer availability varies; a clean result covers executed paths only.

In Browser Linux the prepared repository is `~/work/c-foundry`.
Use `nano native/projects/tinydb/table.c` from there (Ctrl+O, Enter, Ctrl+X).
The compiler is native to the emulated Linux guest, not the inline Wasm
compiler. Keep editing this same project directory. Before stopping the
temporary guest, use **Export work archive** on the Browser Linux page and
verify the download. Restore the archive into a fresh session using the
[setup and recovery guide](https://snowch.github.io/c-foundry/#/setup); verify
your own table.c before continuing. Do not unpack the original bundle over
your edits. Also export your learner module separately before changing course
versions:

```sh
export_file ~/work/c-foundry/native/projects/tinydb/table.c
```

In a fresh prepared guest, upload the intended file under its exact name
table.c using Upload and save files. Inspect ~/table.c and the destination
first. If the destination already contains your edits, stop. For an
untouched starter only, explicitly restore that saved module with
`cp -i ~/table.c ~/work/c-foundry/native/projects/tinydb/table.c` and confirm
only if you intend the replacement; rerun checks. This preserves the new
course tools and tests. Keep backups until recovery is verified.
The bundled TinyDB in the separate command workspace is a
different implementation, not this checkpoint or your saved work.

After checkpoint 1 passes, continue to `QUERY.md` for checkpoint 2.
It adds a bounded INSERT/SELECT parser and executor using your existing
table.c. Keep your completed module; do not replace it with a new starter
or reference.
