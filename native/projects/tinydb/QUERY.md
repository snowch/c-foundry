# TinyDB — checkpoint 2: parse and execute two statements

Complete checkpoint 1, the owned table, first. Continue in this same project
directory. Keep your own table.c; the second checkpoint adds query.h,
query.c and query-tests.c, not a replacement table. The parser constructs a
caller-owned DbQuery; it never writes the table. The executor delegates to
the table API you wrote, not a second data store.

## Deliberately small grammar

These are the only two statements:

```sql
INSERT INTO people VALUES (8, 'Lin', 10);
SELECT * FROM people WHERE id = 8;
```

The fixed keywords and identifiers are case-sensitive exactly as above.
Space and tab may precede/follow tokens; words must not run together,
and whitespace is optional around punctuation. A final semicolon is
required; only spaces/tabs may follow it. One statement per call.
IDs are decimal digits with value 1..INT_MAX; scores are decimal digits
0..100. No sign; leading zeroes are allowed. Names are 1–31 bytes: A–Z, a–z, decimal
digits or spaces in single quotes, with no escape sequences. Names retain
their spaces. This is not full SQL: no UPDATE, DELETE, other tables,
column lists, expressions, comments, or multiple statements. Later
checkpoints may extend the grammar.

Read query.h. For valid NUL-terminated text, parse into a temporary DbQuery
and copy only after complete syntax and domain validation. Check numeric
range before multiplying/adding a digit; do not use overflow to detect
overflow. Reject a name before exceeding its capacity. Keep input text
and the caller's output unmodified on failure. SELECT's unused name is
empty and score zero. Execute only a successfully parsed command. INSERT
uses db_insert and leaves any caller output unchanged; SELECT uses db_find
and copies the row to a separate output. Preserve DB_DUPLICATE, DB_FULL,
DB_NOT_FOUND and DB_INVALID exactly as the existing table specifies.

## Predict before implementing

Starting empty, parse and execute INSERT for ID 8, name Lin, score 10.
Next parse an INSERT for ID 3 with score 101. Finally parse and execute
SELECT for ID 8. Which calls succeed? What is the table count and selected
row? What should happen to the previously selected output if a valid
SELECT for ID 17 returns DB_NOT_FOUND? Compare your answer on the
capstone page, then write your own additional caller test in a scratch file.

From the prepared repository root:

```sh
make project PROJECT=tinydb
make project PROJECT=tinydb-query
```

Checkpoint 1 should pass with your completed table. The untouched query
starter compiles but fails at its first valid parse check. Implement the
TODOs in query.c, leaving your table and both caller tests intact.

```sh
make project PROJECT=tinydb-query
```

The final success line begins "PASS TinyDB checkpoint 2". The independent
caller tests check complete syntax, whitespace, numeric/name boundaries,
invalid output preservation, real table dispatch, duplicate/full precedence,
missing lookups and separate returned ownership. The check exercises selected
cases, not every possible string or production-grade parsing. Compare the
separate references only after your attempt:

```sh
make project PROJECT=tinydb-query REFERENCE=1
```

Student mode compiles table.c and query.c, so a correct parser still needs
your completed table. Reference mode compiles both separate reference files
without overwriting either learner module. On supported native toolchains
add SANITIZE=1 for executed-path memory/undefined-behavior checks.

In Browser Linux the prepared repository is ~/work/c-foundry. Use
nano native/projects/tinydb/query.c (Ctrl+O, Enter, Ctrl+X).
The compiler is native to the emulated guest. Before stopping, export the
work archive and verify the download. Also export both learner modules
separately before changing course versions:

```sh
export_file ~/work/c-foundry/native/projects/tinydb/table.c
export_file ~/work/c-foundry/native/projects/tinydb/query.c
```

Keep their exact names and your whole-work archive. Restore the course
snapshot using the setup guide only into a fresh guest of the intended
version. To carry learner code into a newer prepared bundle, upload the
two intended files separately, inspect their content and the destination;
stop if the destination already contains your edits. Only if replacing
untouched starters deliberately, copy with cp -i and confirm:

```sh
cp -i ~/table.c ~/work/c-foundry/native/projects/tinydb/table.c
cp -i ~/query.c ~/work/c-foundry/native/projects/tinydb/query.c
```

Verify both source files and rerun both checkpoints. Do not unpack the
original bundle over saved work or replace newer tools and tests with an
old snapshot. Browser marks and inline drafts are not a guest backup.
