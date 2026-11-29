# C Foundry flat-file release checkpoint

This is the bounded flat TDB1 teaching artifact, not a packaged SQL server or an integrated page index/WAL/concurrent database. Use a fresh isolated working directory; the named export program can replace its own demonstration `people.tdb`. Preserve needed files elsewhere.

## Verify source and environment

- Source revision: record `git rev-parse HEAD` on a native source checkout, or the published revision/bundle identifier when using Browser Linux (the source-only bundle does not contain Git history).
- Record actual compiler version (`gcc --version` or equivalent), `CC`, and flags. The native example runner uses C17 with strict warnings; distinguish sanitizers and the selected host from ordinary builds.
- Run `make check-examples PART=5` and `make check-examples PART=6`. Record their actual outputs and any skipped/unsupported tests; no hardware performance claim follows from a count.
- Run `make example EXAMPLE=persistence-5 KEEP_FILES=1`, then `python3 tools/check_release_fixture.py .build/files/persistence-5/people.tdb`.
- Retain/download an independent copy of the file and this completed checklist. Browser workspace and Linux guest files have separate lifetimes; no physical durability guarantee.

## Artifact contract

Original fixture: 88 bytes, TDB1 magic, version 1, width 40, count 2, reserved 0. Record offsets 8 and 48, ID and score are little-endian uint32_t, name field occupies 32 bytes with a nonempty terminating zero. Original rows: ID1 Ada score90; ID2 Grace score80. The checker verifies exact independent bytes, not just output count.

To import in a fresh native/Browser Linux session, rebuild the supported single-file export program from native/examples/persistence-5/main.c using `gcc -std=c17 -Wall -Wextra -Wpedantic -Werror native/examples/persistence-5/main.c -o .build/fixture-import` (create .build if needed). Run `./.build/fixture-import import PATH`, replacing PATH with the copied artifact path. Verify both complete displayed rows, and rerun the byte checker. Only import the copy, not overwrite it.

## Feature and limit record

| Feature | This checkpoint |
| --- | --- |
| Save/load flat record file | Supported, bounded eight rows, unique positive uint32_t IDs and 31-byte nonempty terminated names |
| Byte format | Eight-byte header, 40-byte records, 8-bit bytes, explicit little endian; accepted name suffix bytes normalized on decode |
| Invalid/truncated input | Reject and preserve logical live table; see the independent persistence tests |
| SQL, indexes, transactions | Separate instructional components, not integrated in this release artifact |
| Concurrency, crash-safe replace, physical durability | Not established |
| Hardware timing, arbitrary format migration | Untested/unsupported |

Record actual observed results, remaining limitations and failure conditions here before sharing. A passing example does not certify all inputs or future builds.
