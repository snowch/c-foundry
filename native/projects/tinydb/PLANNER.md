# Checkpoint 6: choose a bounded access path

Keep your completed table, query, persistence, pager and index modules.
Read Chapter 28 before starting. The fixture uses all five modules to
insert, save, load, pack and index a table. The planner adds no file format,
SQL syntax, join implementation, concurrent access or physical I/O claim.

## Contract

- Use a successfully built, immutable index and separate caller-owned
  output objects. A positive inclusive interval requires `lo > 0` and
  `hi >= lo`. A plan owns a copy of the active packed snapshot.
- Estimate scan as the decoded row count. Estimate index as
  leaf count + four + min(row count, inclusive interval width). Widen
  before subtracting and adding the interval width. AUTO chooses the
  smaller estimate, with scan on a tie. Forced paths are also supported.
- Execute against the same active page bytes and page count. This is
  snapshot equality, not pointer identity. Rebuild and replan after a
  changed snapshot. Only successful, immutable plans and indexes are
  inputs to execution.
- Scan decodes rows, tests the inclusive interval and orders copied
  results by key. Index execution uses point lookup for equal bounds
  and inclusive range otherwise. An absent match succeeds with zero
  rows. No result borrows a pointer into the snapshot.
- Publish the result and counts only on success. The scan count is the
  number of outer decoded rows visited; index count is the number of
  index API calls; returned count is the result length. These are not
  total operations, elapsed time or device measurements. Full snapshot
  validation, internal index navigation and scan sorting are omitted.

## Independent predictions

The nine keys (in insertion order) are 30, 10, 50, 20, 40, 60, 5, 45, 35.
The three minima are 5, 30, 45. Predict before running:

| Inclusive interval | Scan | Index | AUTO | Ordered keys |
| --- | ---: | ---: | --- | --- |
| [30, 30] | 9 | 8 | index | 30 |
| [30, 31] | 9 | 9 | scan | 30 |
| [20, 50] | 9 | 16 | scan | 20, 30, 35, 40, 45, 50 |
| [42, 42] | 9 | 8 | index | none |

For [21, 45], predict both forced paths. The keys are 30, 35, 40, 45;
the counter triples (scan rows, index calls, returned rows) are (9, 0, 4)
and (0, 1, 4). Run the independent caller to compare.

Change row 30's name while retaining the page count and IDs. Predict how
an old plan behaves. It must reject and leave both outputs unchanged.
A fresh plan uses the changed snapshot. Compare the actual named row fields
in both paths, not only the number of matches.

## Build, test and retain your work

Run each earlier project contract before editing `planner.c`.
`make project PROJECT=tinydb-planner` compiles all six learner modules
and runs the independent caller in a scratch directory. A test-only adapter
forwards calls to the actual selected index module and records point and
range entries separately from the counters returned by your planner. Scan
and stale requests must make no index call; point and range execution must
call the matching API exactly once. This is not a production API change.
After attempting
the implementation, `make project PROJECT=tinydb-planner REFERENCE=1`
runs separate reference modules; it does not overwrite your files.

Export the full Browser Linux work archive and verify it. Export each of
the six edited module files separately as well. Restore a current-version
archive into a fresh guest, inspect the files, and rerun all six contracts.
