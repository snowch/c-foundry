# Reconcile reproducible artifacts after a chapter integration

This is the bounded #105 infrastructure change. It does not change the
course source formats, the current-version offline/guest recovery contract,
branch protection, publication, or any independent review requirement.

## Ownership and graph

| Derived output | Authoritative inputs | Existing deterministic builder |
| --- | --- | --- |
| `docs/course-audit/coverage.md` | Current `dist/course.js` registry and authored chapter, reference, navigation, hub, capstone and other audit ledgers in `docs/course-audit/` | `node tools/report_course_audit.cjs --write` |
| `dist/assets/c-foundry-browser.tar.gz` | Root LICENSE, README, Makefile; permitted native and tools source files; lessons.js, sample TDB, bundled TinyDB C source; offline manuals and root documentation selected by the builder | `python3 tools/build_browser_linux.py` |
| `dist/assets/c-foundry-browser-manifest.json` | Same exact ordered source bytes and resulting archive digest/size | Same bundle builder |
| `dist/assets/browser-linux-sources.json` | Native C/header subset of the same selected sources | Same bundle builder |

The report does **not** generate any authored ledger (original or replacement
values, dispositions, historical baseline, review evidence). The bundle
builder fixes ordering, archive metadata and gzip timestamp and embeds
source bytes only, not compiled outputs, browser state or learner data.
Manifests, archive and editor inventory are three views of the same inputs.
Offline imported manual content, attribution, source provenance and
human-reviewed curriculum/readings are not conflict-resolution targets.
Other generated-looking files (in particular chapter mirrors and audit
deltas) are **not** in this allowlist: their authoritative decisions need
separate review and appropriate generators.

We retain the four committed outputs in this PR: current source/offline
distribution and source-parity tests consume them; dropping them requires
a coordinated current-version static build, offline install, source editor
and guest verification change. Nothing is retained for historical-user
compatibility. The accepted CI split still builds and verifies the exact
current release and gates deployment on all required tests.

## One explicit command

After ordinary non-force integration, inspect the merge and resolve any
authored conflicts deliberately. When only the allowlisted outputs remain
unmerged, run from the checkout:

```sh
python3 .github/scripts/regenerate_derived.py --write
```

This calls the two existing writers in order, then both existing checkers,
prints each output's SHA-256 and byte count, and fails on generator/check
failure. It rejects any unmerged path outside the four named outputs before
writing, does not stage, commit, push, change branches, edit authored
ledgers or install merge drivers. Do not substitute it for reviewing both
sets of authored changes. Review `git diff`, then explicitly stage those
four outputs, verify the integrated candidate and run the full exact-head
checks. Use normal review and merge gates, not force-pushes.

For a read-only check, use:

```sh
python3 .github/scripts/regenerate_derived.py --check
```

The default is also check-only. Missing or incorrect bytes fail rather than
silently healing; the check path does not write. The static CI job runs
`test_derived_artifacts.py` on a disposable source copy, testing each
corrupted output, all four missing files, two identical full regenerations,
unchanged authored source digest inventory and rejection of an unclassified
conflict before any generator runs. All existing npm/browser/guest/native/
portable checks and the fail-closed aggregate remain unchanged.

## Reproduction: two real independent branches

Observed 1 December 2026 on an ordinary local Linux worktree (not a hosted
CI timing comparison), using main `9be7971b1c11b8e292a9926db117de10b6900f73`
after the independent merge of #108:

- #109 exact integrated head `166687aac4705185e098e3f023ad566c09c48877`
  (Chapter 33 recovery/error contracts).
- #110 exact integrated head `887d4333bbf9b53b2069b8c77d012c50f78ababa`
  (Chapter 28 learner-owned planner).

A disposable detached worktree at #109 merged #110 with
`git merge --no-commit --no-ff <head110>`. Exactly the four allowlisted
paths conflicted; no other path did. Relative to the actual main ancestor,
the 11 and 34 non-derived changed files were disjoint; each combined file
matched the corresponding branch blob byte-for-byte before regeneration,
including both authored chapter ledgers and capstone original history.
Integration procedure (use a new disposable directory, never an active
learner checkout):

```sh
git worktree add --detach /tmp/c-foundry-integration <head109>
cd /tmp/c-foundry-integration
git merge --no-commit --no-ff <head110>
git diff --name-only --diff-filter=U
# Bring this reviewed command into that disposable worktree if not already present.
python3 .github/scripts/regenerate_derived.py --write
# Verify each authored branch blob and stage only the four regenerated paths.
python3 tests/browser-linux-bundle.py
node tests/course-audit.cjs
node tests/tinydb-capstone-audit.cjs --baseline
node tests/tinydb-planner-delta.cjs --baseline
```

The command completed its two writes and two checks in **1.614 seconds**
(local wall time with Bash time). The former procedure required four
separate builder/check invocations plus manual conflict classification;
this takes one invocation with explicit refusal of unclassified conflicts
and printed exact hashes. This is a reduction in human command count from
four to one, not a claim that compression itself or hosted CI is faster.

The combined output was 1,014 source-only archive entries, 1,366,446
compressed bytes; both source parity and the exact capstone/planner
baseline checks passed (2,905 current capstone fields and 2,912 delta
fields), all 44 chapter audits and mutation checks passed (20,475 current
chapter items).

| Combined artifact | SHA-256 |
| --- | --- |
| coverage.md | `2f1a1111dd38c6da02d4e61bb0930869aaa4019c4dc6a4acc23564f5c14a869d` |
| browser-linux-sources.json | `81868910b9a94d575c87083a68d318f14753ee58e1fb83c1a108a5cf5f5a6a57` |
| c-foundry-browser-manifest.json | `f1007e727594f6da0b1aa95d94332da067fa582f42bf081e682d995f8d7a1882` |
| c-foundry-browser.tar.gz | `01155e045d9a5fd20ecbe86e15b8aea6b8eac309959d4b88481f706ce0c6db21` |

A second clean detached checkout of the disposable combined commit
`415a3d03244f1c459a6b0aa2fd6c8b36ac4ce016` first verified these four
hashes; after removing all four from that isolated checkout, check failed,
write restored the same four hashes, and `git diff --exit-code` and
`git status --short` verified a clean tree. That ephemeral combined commit
was not pushed, reviewed, merged or deployed; the public input commits and
procedure above are the reproducible evidence. The actual combined review
candidate must be created after the relevant earlier merge and receive
its own full CI, not be approved using this proof or historic passing CI.
