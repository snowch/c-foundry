# TinyDB checkpoint 5 — an ordered index over packed pages

Continue with your own table, query, persistence and pager from checkpoints
1–4. The independent caller parses and executes INSERTs, saves and loads
TDB3, and packs the loaded records in insertion order. Add only `index.c`.
Its input is a packed snapshot. The finished index has its own copy of
that snapshot, and the existing pager resolves its page/slot locators.

## Predict a lookup

Use the caller's nine inserts in the order 30, 10, 50, 20, 40, 60, 5, 45, 35.
Each 31-byte name produces a 37-byte record, so each row has one page and
uses slot zero. Start with an empty directory. The fifth distinct key in
a leaf triggers a split. Sort the five entries, leave two on the left and
place three on the right. Recompute the directory minima and link left to
right, preserving the old successor. Route equality with a separator to
the leaf whose minimum matches that key. Predict the final directory,
the locator for 30, and the keys returned by [20, 50].

Compare your choices after trying. The directory minima are 5, 30 and 45.
Its leaves contain [5, 10, 20], [30, 35, 40] and [45, 50, 60].
The associated page IDs are [6, 1, 3], [0, 8, 4] and [7, 2, 5], with
each slot zero. 30 routes to the second leaf, then resolves page 0, slot 0.
The range [20, 50] visits all three leaves and yields
20, 30, 35, 40, 45, 50, including both ends.

For transfer, try [21, 45]. Predict the starting minimum, copied keys and
final row's locator. Compare with a half-open range [21, 45), as used in the
original chapter exercise. Explain why following integer leaf IDs visits
keys in order even though the pager's page IDs do not increase along the
range. The capstone page has a separate answer.

## Implement and check the contract

Read `index.h`. Validate the snapshot with `db_unpack_pages`. Walk its
validated page IDs and slot counts in order and associate each decoded
row's key with that page/slot pair. In `DbIndex`, `count` is the number of
directory children. An empty input has no children. Use consecutive IDs
as leaves are allocated, and `DB_INDEX_LEAF_LIMIT` as the end of the chain.
The directory contains each leaf's minimum. A key below every minimum
routes to the first child. Each leaf holds four entries at most, and after
the first split every leaf contains at least two entries. Before
publishing a full successful build, keep both the index and its snapshot
in a temporary object. Capacity is 16 rows across up to eight leaves.
A rejected build leaves the destination unchanged.

For a positive key, point lookup searches the routed leaf; it returns
`DB_NOT_FOUND` if the key is absent. For a positive interval with
`lo <= hi`, range lookup routes once, skips keys below the lower bound,
copies matches in order across leaf links, and stops after the upper
bound. A valid empty range succeeds with zero rows. Resolve locators
through `db_pager_get` and check that the copied row's ID agrees with its
index key. Failed calls preserve their outputs. Keep outputs separate
from the index. Use a successfully built index as immutable and rebuild
it from a fresh snapshot after source changes. Integer references and
owned arrays allow a complete index to be copied by value.

The directory is scanned in this bounded project. Directory and leaf visits
happen inside the index. Each call to `db_pager_get` validates the entire
packed snapshot and resolves a locator before copying the row. Counting index
visits alone leaves out that work. The mutable chapter examples
also demonstrate deletion, borrowing and merging. TDB3 is still the only
portable file format. This project does not measure disk I/O, cache hits or
physical performance.

Run from the prepared repository root:

```sh
make project PROJECT=tinydb
make project PROJECT=tinydb-query
make project PROJECT=tinydb-persistence
make project PROJECT=tinydb-pager
make project PROJECT=tinydb-index
```

The untouched index starter compiles and fails its empty-build check.
Edit `native/projects/tinydb/index.c`, leaving the caller and your earlier
four files in place. The final line begins PASS TinyDB checkpoint 5.
The caller compares complete rows with independent linear searches and
key order, uses literal minima and locators, checks boundary keys and
copy ownership, and covers empty, single and maximum snapshots. On targets
that represent 65537, the caller checks full-width routing across two leaves,
including keys whose low 16 bits collide. Zero and negative range lower bounds
must return DB_INVALID with the previous count and row preserved. The
mixed insertion fixture uses multiple slots on some pages. After your
attempt, use the separate reference files:

```sh
make project PROJECT=tinydb-index REFERENCE=1
```

This compiles all five references against the same caller without
overwriting learner source. Both modes run fixtures in temporary
directories. Supported native compilers can add `SANITIZE=1`. Browser
Linux runs the compiler in an emulated guest. Inline Wasm and the bundled
command-workspace TinyDB have their own files.

## Keep all five modules

In Browser Linux, use `nano native/projects/tinydb/index.c` from the
prepared root. Ctrl+O then Enter saves. Ctrl+X exits. Export the whole work
archive and verify the download before stopping. Also keep separate files:

```sh
export_file ~/work/c-foundry/native/projects/tinydb/table.c
export_file ~/work/c-foundry/native/projects/tinydb/query.c
export_file ~/work/c-foundry/native/projects/tinydb/persistence.c
export_file ~/work/c-foundry/native/projects/tinydb/pager.c
export_file ~/work/c-foundry/native/projects/tinydb/index.c
```

Restore a same-version archive into a fresh guest. To migrate to a newer
prepared bundle, upload only the intended module files using their exact
names. Inspect uploads and destination files before copying. If a
destination has edits, reconcile them before copying. Keep the new index
starter if you had no `index.c` to export.

```sh
cp -i ~/table.c ~/work/c-foundry/native/projects/tinydb/table.c
cp -i ~/query.c ~/work/c-foundry/native/projects/tinydb/query.c
cp -i ~/persistence.c ~/work/c-foundry/native/projects/tinydb/persistence.c
cp -i ~/pager.c ~/work/c-foundry/native/projects/tinydb/pager.c
cp -i ~/index.c ~/work/c-foundry/native/projects/tinydb/index.c
```

Verify all five files and run all five contracts before relying on the
recovered copy. Keep your backups until verification.
