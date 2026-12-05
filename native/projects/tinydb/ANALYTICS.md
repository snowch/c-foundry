# TinyDB checkpoint 10 — composed column analytics

Complete checkpoints 1–9 in your own tree first. Read
[column.h](column.h) and [COLUMN.md](COLUMN.md), then the two Part 11
columnar chapters, especially [horizontal reductions](https://snowch.github.io/c-foundry/#/chapter/simd-reductions/1).
This typed action uses the same DbApp.table; SQL remains INSERT and SELECT by ID. There is no new table or storage backend.

## Predict before editing

With IDs 30, 10, 50, 20, 40, 60, 70, 80, 90 and scores
90, 20, 90, 0, 100, 80, 79, 85, 80, find range [80,90] inclusive.
Write down the lower masks for >=80, upper-exclusion masks for >=91,
intersection masks, indices, IDs, count, sum, min and max. Do not sort:
ordering comes from the table storage order.

Compare after prediction: lower masks 5,11,1; above masks 0,1,0;
intersection 5,10,1. Indices 0,2,5,7,8; IDs 30,50,60,80,90.
Count 5, sum 425, min 80, max 90. Change ID 10 to score 88 in the
actual table; an earlier snapshot still returns the old five rows.
Fresh action yields masks 7,10,1; IDs 30,10,50,60,80,90; count 6,
sum 513, min 80, max 90.

Try [100,100], [0,100] and a range selecting no scores. Above 100 cannot
occur: skip the upper filter when hi is 100 instead of passing 101.
An empty result has has_rows=false and zero min/max/sum by this typed
contract, not SQL NULL. A row whose score is zero is not an empty result.

## Implement

1. Read analytics.h and independent analytics-tests.c. Keep column.h and
   all nine prior learner modules. Edit analytics.c, not the test adapter.
2. Validate pointers, range and mode. Call db_column_filter on the actual
   copied snapshot for >=lo; if hi<100 call again for >=hi+1. Propagate either
   failure. The column filter validates the snapshot, including count,
   positive unique IDs and score domain.
3. Intersect each lower mask with the complement of the excluded mask.
   The lower mask limits valid lanes; iterate only active lanes, reconstruct
   storage position base+lane, copy ID and index and accumulate unsigned
   sum (at most 16*100). Initialize min/max on first selected row; record
   has_rows. Publish the complete candidate only on success. Start with the
   scalar SUM; the optional native extension below is a separate experiment.
4. Implement db_app_analytics by constructing a fresh owned snapshot from
   app->table each time. A retained snapshot is an intentional old copy.
   No stale pointer or cached column is allowed.

Run:

```sh
make project PROJECT=tinydb-analytics
make project PROJECT=tinydb-analytics REFERENCE=1
make project PROJECT=tinydb-analytics CC=clang
python3 tools/check_tinydb_analytics.py --compiler gcc
```

The student command builds the actual selected ten modules (the test-only
column observer compiles the chosen column.c once and forwards calls).
On a supported x86-64 SSE2 target, the separate reference command requires
both the existing packed predicate and the new packed SUM stage. The
ordinary learner command also accepts the portable-only implementation.
The column observer records real calls and modes and injects failures
independently at either call. The separate test-only packed observer checks
each full batch's base, exact mask and reduced subtotal against rows; it
requires no new production result field. The strict native source checker
also checks the actual analytics compilation listing for packed AND,
32-bit lane adds and lane shifts/shuffles. The predicate listing alone
does not establish packed SUM; earlier checkpoints
still test the modules' own contracts. The row oracle walks DbTable.rows
directly with two scalar inequalities, never using the column functions.
The caller compares ordered indices and IDs, every valid mask and exact
aggregates, and sweeps all 5151 valid bound pairs in both modes, plus all
row counts 0..16 and all sixteen possible full-batch masks. Invalid/failed inputs preserve the exact pre-existing
output bytes. The standalone checker runs isolated edited source and
wrong-result controls, never writes your actual learner files.

## Optional native experiment: reduce the selected full batches

Keep the same learner-owned analytics.c, column.c and result contract.
After the portable version passes, apply the horizontal reduction from
[Part 9 SIMD reductions](https://snowch.github.io/c-foundry/#/chapter/simd-reductions/1)
to the composed range, not to either collaborator's whole sum.

For the original fixture, predict the masked score lanes and subtotals:

| Batch | Composed mask | After rejected lanes become zero | SUM contribution |
| --- | --- | --- | --- |
| base 0 | 5 | 90, 0, 90, 0 | 180 |
| base 4 | 10 | 0, 80, 0, 85 | 165 |
| base 8 (one live lane) | 1 | 80 (scalar) | 80 |

The total is 180 + 165 + 80 = 425. The count, ordered IDs, min, max and
has_rows must not change. Setting a rejected score to zero for SUM does
not make it a selected row or a zero minimum.

### Move your actual current learner tree to an external native host

This optional experiment needs an external x86-64 Linux host with GCC,
Make and Python 3. The Browser Linux guest is i586: its portable contract
is valid, but the guarded native SUM branch is not compiled there. Do not
download the original course source bundle for this step; that contains
the unedited starters, not your work.

1. In your live Browser Linux guest, finish the portable learner checkpoint
   and run the student command (no REFERENCE=1). Record the file identities
   of all ten edited modules before exporting:

   ```sh
   cd ~/work/c-foundry
   make project PROJECT=tinydb-analytics
   p=native/projects/tinydb
   sha256sum "$p/table.c" "$p/query.c" "$p/persistence.c" "$p/pager.c" \
     "$p/index.c" "$p/planner.c" "$p/recovery.c" "$p/app.c" \
     "$p/column.c" "$p/analytics.c" > tinydb-learner-before.sha256
   ```

   After the successful learner run, choose **Export work archive** on
   Browser Linux. Keep the downloaded `c-foundry-work.tar.gz` as your
   backup (it now includes the ten edited modules and the checksum list).
   If your original guest stays open, leave its work unchanged. Do not
   overwrite the backup.

2. On the external x86-64 Linux host, point at that exact downloaded
   work archive (adjust the path for your download location and name).
   Inspect it and extract into a fresh temporary directory:

   ```sh
   archive="$HOME/Downloads/c-foundry-work.tar.gz"
   tar -tzf "$archive" | head
   host_copy=$(mktemp -d)
   tar -xzf "$archive" -C "$host_copy"
   cd "$host_copy/c-foundry"
   sha256sum -c tinydb-learner-before.sha256
   gcc -dumpmachine
   gcc -dM -E -x c /dev/null | grep -E '^#define (__x86_64__|__SSE2__) '
   make project PROJECT=tinydb-analytics
   ```

   All ten checksum checks and the learner contract should pass before
   editing. Continue with the optional native experiment only if both
   compiler macros appear. A reference run does not establish that your
   transferred learner tree is complete. Retain the same nine prior
   modules and edit only `native/projects/tinydb/analytics.c`.

### Implement the optional packed SUM in your native learner copy

1. In analytics.c guard the optional intrinsics with
   `defined(__x86_64__) && defined(__SSE2__) && !defined(DB_COLUMN_FORCE_PORTABLE)`.
   Only in AUTO and for four live lanes, copy exactly four validated
   int32_t scores into an __m128i local using memcpy (do not assume vector
   alignment). Expand each composed mask bit into a 32-bit all-ones or
   zero lane, and AND that vector with the scores.
2. Horizontally sum (a,b,c,d) by adding the vector to itself shifted
   right eight bytes, then adding that result to itself shifted right
   four bytes. In the low 32-bit lane you now have a+b+c+d (at most 400).
   For SSE2 use _mm_add_epi32, _mm_srli_si128, and extract the low lane.
   Add the subtotal once to result.sum. Never load beyond a full batch.
3. Reuse the stable gather and scalar min/max/presence loop in both
   modes. Skip the scalar SUM contribution only when that entire batch
   already contributed a packed subtotal. A tail of 1–3 rows and every
   batch in PORTABLE still use the scalar SUM.
4. Compare your predictions with the actual reference run and the
   independent acceptance caller, then edit your own learner source and
   compare AUTO and forced-portable output. Do not edit checkpoint 9.

### Compare your actual native and portable results

On the verified external x86-64 SSE2 learner copy:

```sh
make project PROJECT=tinydb-analytics REFERENCE=1
make project PROJECT=tinydb-analytics
make project PROJECT=tinydb-analytics CC='gcc -DDB_COLUMN_FORCE_PORTABLE'
gcc -std=c17 -O1 -I native/projects/tinydb -S native/projects/tinydb/analytics.c -o /tmp/tinydb-analytics.s
python3 tools/check_tinydb_analytics.py --compiler gcc
```

Inspect your own assembly for packed mask AND, packed 32-bit additions
(e.g. paddd) and byte shifts or equivalent shuffles. The strict reference
prints its observed fixture subtotals, but your ordinary learner command
does not require this instrumentation. The checker examines the reference
analytics translation unit; compare its independent wrong-result controls
to your source. As a deliberate local experiment, omit the scalar tail
from your own code and rerun; the row oracle rejects that result (345, not
425). Restore the tail and rerun. Try using the lower-only mask for SUM;
that wrongly includes score 100 in the second batch. Restore the composed
mask. On other targets, including the guest, implement and test the
portable source, and reason through the same packed lane model rather
than claiming SSE2 executed.

### Bring only your verified edited analytics.c back

After restoring the correct composed mask and scalar tail, both the
ordinary and forced-portable learner commands must pass on the host.
Check that all nine earlier modules are unchanged, and record the new
analytics source digest:

```sh
grep -v '/analytics[.]c$' tinydb-learner-before.sha256 | sha256sum -c -
sha256sum native/projects/tinydb/analytics.c
```

Keep the verified original archive. If necessary, restore it in a fresh
Browser Linux guest following **Restore a downloaded work backup**.
Open the checkpoint 10 Browser Linux command. Under **Edit a course file
in this browser**, select `native/projects/tinydb/analytics.c`, choose
**Import source file**, and select that same edited file from the native
host copy (transfer just that file to your browser device first if the
host is remote). The import changes the editor draft only; choose **Run edited
source in Linux** to transfer this single module and run the actual
guest learner contract. Do not replace the nine prior modules, and do
not import the host's generated binaries.

In the guest terminal compare the analytics digest to the new host digest
and verify the unchanged nine source digests before running the student
command again:

```sh
cd ~/work/c-foundry
grep -v '/analytics[.]c$' tinydb-learner-before.sha256 | sha256sum -c -
sha256sum native/projects/tinydb/analytics.c
make project PROJECT=tinydb-analytics
```

The guest should pass its portable contract, not report native SSE2
execution. Repeat the original all-ten checksum command, redirecting to
`tinydb-learner-after.sha256` instead of the before list. Export the
revised analytics.c and a new full work archive with the ten learner
modules. Keep the previous archive until you've restored the new one,
checked the new ten-file manifest, and rerun all ten learner contracts.

## Explain work without a hardware claim

For N=9 and five selected rows, the composition makes two threshold calls
(18 logical score comparisons), followed by one mask intersection per
batch (3), nine live-lane checks and five selected-row reductions. Each
filter also validates the snapshot and gathers its own output, so those
counts do not include all work. A row oracle examines nine rows; because
the predicates may short-circuit, count comparisons separately from row
visits. Snapshot copies N IDs and N scores; on a compiler with 4-byte int
this is 72 logical payload bytes, not a count of bus transactions. It does
not include names, validation, padding or copies of intermediate results.

The guarded filter may use packed compares for complete groups. Separately,
the native reference analytics SUM uses packed additions on complete
groups, and scalar tail contributions. Stable gather and extrema remain
scalar. The five reductions above count logically selected values, not
individual SIMD instructions; the two packed subtotals plus one scalar
tail are a different implementation of the same SUM. No merged analytics
ISA label is exposed. The bound of 16 rows is far too small for a cache or bandwidth
speedup conclusion; no timing is claimed for emulator or native output.
For later real measurement, separate setup and lookup, verify equal
outputs, record compiler/target/flags and workload, repeat trials and
report intervals/variation and limitations.

## Export your work

Export analytics.c and the current full archive containing all ten edited
modules. Restore in a separate fresh guest. Rerun all ten project contracts
without selecting references, verifying your actual edits first. Keep the
backup until you've confirmed recovery.

After checkpoint 10 passes, continue to [OPERATORS.md](OPERATORS.md).
Keep all ten modules; checkpoint 11 composes real ID and score actions
and joins selected row copies without expanding the SQL grammar.
