# Manual navigation — editorial decisions

Scope: shared header, the all-section and section-3 indexes, their actual
search/filter/back/restart states, the authored wrapper around each included
manual and the course-reference wrapper. The learner prerequisite is knowing
that a library function and an OS syscall are different; the first-program
documentation lesson remains linked. This is not a rewrite or independent
re-review of every licensed manual paragraph or every cited chapter sentence.

| Decision | Reviewed source context and rationale |
|---|---|
| header-entry | Add visible **Man (3)** and accessible label “Man (3): C library manual pages”. The label is not a claim every manual is section 3; its destination defaults to that section. A new header visit starts clean. |
| index-guidance | Replace “These 96 included Linux manual entries work after you download the course for offline use. Search by function name or a word in its description.” with “These 96 included Linux manual entries work offline after the course is saved. Section 3 describes C library functions; section 2 covers Linux system calls and section 7 gives general guidance. Search by function name, description, or a notation such as printf(3).” This identifies the actual supported sections, exact notation and prerequisite to offline use; it does not promise general system-manual availability. |
| section-controls | Add “Manual section” with explicit All/3 C library functions/2 Linux system calls/7 Overview and conventions. The existing 96 entries remain accessible; actual filtered counts are 81/12/3, not fabricated. |
| search-controls | Keep “Find a manual page”, examples and accessible label; exact query notation selects its actual included page, ordinary keywords search descriptions. |
| result-states | Replace bare “0 entries” feedback with “No included entries match. Try another name or choose All included sections.” Keep singular “1 entry” and plural counts appropriate to visible rows; verify actual query/section controls on both index routes. |
| history-and-restart | Preserve query, section, visible entries and count on Back or same-entry reload and coordinated restart. New header navigation uses default section 3. Verify both index routes; neither changes lesson completion or draft. |
| individual-scope | Keep the authored Linux/glibc/C17/STANDARDS scope note, including musl/inline availability limits. This tells a novice a host-specific extension is not a universal C guarantee. |
| attribution | Keep original source, copyright and licences links and attribution on each manual. Imported source and summaries are preserved under their actual licences, never counted as newly authored prose. |
| reference-guidance | Keep course-note label, specific lesson links, the offline included-excerpt description and the explicitly online/new-tab optional reading label. Related explanation/pitfall/question/answer excerpts are repeated from chapter sources; the inventory reconciles them but does not independently re-review all those sentences here. |
| missing-page | Keep explicit missing-page/reference feedback and a working route back to included manual search. Unsupported entries should not resemble available documentation. |
| index-structure | Retain index titles, links and listed entry identifiers, now in a filterable layout. Structural moves and generated names/attributes are mechanically reconciled, not a new editorial judgment about every title or imported summary. |

Observed findings: the old index omitted a section distinction and exact
notation; the header had no direct library-manual entry. The new filter
needed explicit no-result feedback and a route-history/restart reconciliation
so restored controls could not disagree with visible results. Actual wrapper
scope, source links and reference destination guidance were reviewed and
retained. Imported manual bodies are independently checked by the existing
provenance manifest; no changes to their content are made here.

The JSON inventory records source, route, field, original/replacement,
mechanical disposition and applicable contextual decision. Its field count
includes structural labels, links, repeated chapter excerpts and dynamic
states; it is **not** a count of independently reviewed sentences. The
reconciliation checks current content and the decision rationale/disposition,
with an optional pinned-baseline comparison when that Git history is present.
Exact-commit independent review and actual browser/CI evidence are recorded
on the PR, not inferred from reconciled counts.

### Manual code and block spacing

The browser presentation normalizes mandoc's redundant newline/BR/newline
sequences inside preformatted blocks and removes empty paragraph and
block-adjacent spacers. Code uses a 1.5 line-height and consistent block
margins in the standalone and lesson-embedded manual. Literal blank lines,
indentation, inline markup, links and non-whitespace text remain intact;
the imported HTML bundle, source archive and terminal manual copies are
unchanged. `tests/manuals.cjs` reconciles all 96 entries (491 preformatted
blocks and 870 redundant code breaks); `tests/manual-navigation-browser.cjs`
measures consecutive code lines in both readers and checks responsive layout.

### Manual ERRORS introduction (#76, Part 1 only)

The existing Chapter 1 documentation exercise now follows successful and
negative RETURN VALUE lookup with ERRORS and STANDARDS, and links the
included write(2) reference. The follow-on asks about the specific POSIX
EBADF and EOVERFLOW cases and stale errno. It does not treat a nonzero errno
as a failure indicator or claim that ISO C specifies these POSIX contracts.
The large-count question is mathematical; no huge output or signed overflow
is executed. The separate complete POSIX C demo shows successful output,
the deterministic invalid descriptor failure (clear errno only to distinguish
the newly set error from the prior preset), saving errno before reporting,
and a literal edit in isolated scratch storage. The checker measures actual
output/exit status and verifies EBADF in the program (not the localized
strerror text). No need to run dprintf in the inline C17/Wasm compiler.

The Chapter 1 original-baseline ledger captures the actual new rendered
text/labels/options/links, complete displayed source lines and five feedback
states. The native reading mirror and source-only guest archive include the
same exercise; browser tests verify source equality, the actual bundled
ERRORS text, offline local write(2) destination, saved answer/draft state and
actual guest GCC/Clang checks. Part 2/7 cleanup/propagation and stream/parse
error contracts, recovery policy and database transfer remain follow-on
work under #76; this is not full issue acceptance.

### Manual ATTRIBUTES introduction (#77, Part 1)

The course keeps all 96 licensed imported manual pages byte-identical and
adds a clearly labelled authored explanation, not a fabricated attributes(7)
manual entry. It is available from the manual index, the standalone printf(3)
reader, and the contextual link shown only when the lesson's ATTRIBUTES
section is selected. The note paraphrases the actual Linux attributes(7)
source checked on 29 November 2026 and links to the original as explicitly
online; the local note is available offline, including its native Markdown
mirror in the source-only guest archive.

The beginner lookup uses the actual Thread safety / MT-Safe locale row and
checks the learner's marking and conditional interpretation. It does not
promise universal ISO C safety, concurrent global locale changes, caller
buffer safety, multi-call atomicity, output ordering, async-signal safety or
transaction isolation. The separate note states these distinctions and links
precise existing Part 8 anchors. The Chapter 1 ledger reconciles the actual
labels/links, contextual visibility and four feedback states, while the
shared manual/reference and navigation ledgers include the new route and
native note. Learner drafts, existing error/return choices and explicit
reading completion are unchanged. The runnable synchronized Part 8 and
TinyDB transfer remain a follow-up under #77, not claimed complete here.

### Manual cross-reference navigation (#78, Chapter 33)

The licensed source, original citation text, source hashes, notice and native
manual text remain unchanged. The imported HTML now provides 223 exact
same-inventory SEE ALSO citation link wrappers where mandoc emitted plain
bold name/section pairs; unbundled names (including printf(1)) remain citations.
The shared reader explains the distinction. The inventory reconciles each
rendered link label and exact route separately from the licensed prose and
preserves the original baseline. Chapter 33 follows printf(3) → setlocale(3)
→ localeconv(3) in the actual offline reader, checks their implementation
attributes, and adapts a formatting example with bounded C-locale output.
