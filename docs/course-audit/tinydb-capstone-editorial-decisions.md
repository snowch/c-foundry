# TinyDB capstone and checkpoints 1–2 — contextual decisions (#13)

The old capstone page was an isolated overview with a foundation button and
a separate bundled demonstration. Part 5 now leads to the actual capstone URL.
The SQL-to-row illustration is a conceptual path, not executable code or a C
initializer; checkpoint 2 handles its displayed INSERT form. Checkpoints 1 and 2 are available as a continuous learner-owned
starter: owned table and bounded INSERT/SELECT parser/executor. UPDATE/DELETE
syntax, portable persistence/pager, index, cache-aware and
columnar/SIMD access, recovery, concurrency and network integration remain
outstanding. Existing readings and workshop routes are preserved.

## Contract and evidence

- The project at `native/projects/tinydb/` starts with a buildable TODO
  module. Its bounded table owns inline row values; copied input values
  do not alias the caller’s original buffer, and the returned row belongs to
  the caller rather than the table. Use named fields, not padding bytes.
  IDs, byte lengths, scores, duplicate/full precedence, absent results,
  stable order, failure invariants and reuse are independently specified.
- `tests.c` is a separate caller. The starter fails at its first insert and
  `.reference/table.c` passes the same checks. The runner uses a separate
  build destination for reference and student code and runs in a temporary
  working directory. The regression uses a known-correct edit in a scratch
  copy and seven deliberately wrong contract variants, including update-specific ID validation and nonempty failed-find output; it does not claim
  to evaluate actual novice solutions. Native sanitizer results cover
  executed paths only.
- The capstone prediction uses novel IDs, names and operation order compared
  with the provided acceptance fixture. The answer is a native disclosure,
  not an automatic claim of mastery. Browser Linux guest GCC and Clang
  execute the actual project commands; the inline Wasm runner is separate.
- Preserve the learner-owned module through explicit whole-work export and
  separate module downloads. The full archive is a course snapshot; restoring
  only table.c to an untouched starter can preserve newer course tooling.
  Never extract the original bundle over edited work. The runner and
  reference do not overwrite the source. The guest is temporary and browser
  reading marks/drafts are not backups. Initial and recovered fixtures in
  the browser tests use isolated new guest contexts, not learner files.
- The bundled C TinyDB in command workspace remains a separate demonstration,
  not an already assembled learner project. No concurrency, SQL parser,
  persistence, physical durability or performance claims are made.

The separate audit covers the actual capstone route and entry link, commands,
native contract and starter/reference/test lines and runner. Source mirrors
and the existing Part 5 hub ledger are regenerated. Responsive Chromium and
actual runtime tests do not establish novice effectiveness or physical-device
usability.

## Checkpoint 2 continuation

The second checkpoint adds query.h/query.c and an independent caller in the
same directory. It does not change table.c, table.h or the first caller.
The deliberately small grammar consumes exactly one statement; numeric
range checks precede arithmetic, name bounds precede stores, and parse
failure leaves the caller-owned statement unchanged. Successful execution
delegates to the learner's existing table API. The separate reference build
uses both reference modules; the student build uses both student modules.
The scratch regression proves a correct parser alone cannot pass with the
unfinished table, verifies a known-correct isolated edit and four wrong
contract variants, and never modifies the original sources.

Keep both learner modules and the work archive, with explicit separate
downloads to carry work across newer course versions. No full SQL, parser
robustness proof, portable pager/index, production engine, physical storage
durability or mastery claim. The new exact delta is pinned to the prior
checkpoint inventory; the original historical baseline remains reconciled.
