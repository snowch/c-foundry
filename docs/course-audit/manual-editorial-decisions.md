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
