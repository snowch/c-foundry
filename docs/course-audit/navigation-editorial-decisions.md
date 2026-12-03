# Shared course navigation — contextual editorial decisions (#13)

## Scope

The active navigation is the brand/home link, source link, Course contents
disclosure, expandable part/chapter/practice outline, location breadcrumbs,
and lesson-mark counts. The base application still contains a legacy drawer;
its source labels and inherited links are inventoried separately, not presented
as the current user interface. The Man (3) link and reference content were
already reviewed in the manual-navigation workstream. Dynamic Code runner,
App status, theme, recovery and other runtime dialog states are not certified
by this navigation inventory.

## Decisions

- Preserve the canonical course, part, chapter, reading and practice routes,
  and the existing part aliases. The current part and chapter names match the
  course registry; a reading's location is a position, not a new route.
- A lesson mark expresses the learner's choice to mark a reading complete.
  Use “marked complete” in the course/part count, chapter summary, accessible
  link label and screen-reader status. Practice marks stay separate from
  reading counts and from program output checks; no mark establishes mastery.
- The header count uses a status role and changes only if its text changes.
  Browsing another part must not change the scope of the current route's count.
- Previously, an update from a lesson or practice mark rebuilt an open outline
  and returned it to the route/default chapter, closing other disclosures and
  leaving focus on the document body. Keep the browsed part, the open chapter
  (including intentionally closing all chapters), independent workspace
  disclosure and equivalent keyboard focus when updating marks. #101 now
  renders all parts as native details/summary, with a single named part
  group and a separate named chapter group per part. A route change opens
  the actual route's part and chapter; the course overview uses the last
  reading's part/chapter or Part 1 without fabricating a current page.
  Browsing changes disclosure state, not the URL. Closing all parts or
  all chapters is intentional; same-route updates change marks in place
  without replacing the focused node or opening any disclosure. Each part
  has a separate overview link; no link is nested inside a summary.
- The ledger captures actual renderer fields and count transitions, plus the
  independent focus/disclosure regression fixture. It includes raw fallback
  labels so their presence is not mistaken for omitted navigation source.
  An inventory row is not an independently verified sentence or a mastery
  measure. Runtime error and recovery surfaces remain separate.
- No completion keys, draft keys, route URLs, native C programs or grading
  rules change. Browser checks use fresh isolated contexts; no learner data
  is overwritten. Responsive Chromium emulation is not physical-device or
  novice testing.

## Acceptance evidence

Run `node tests/shared-navigation-audit.cjs` for pinned exact fields,
state transitions and mutation checks. Run `npm run build` and
`node tests/shared-navigation-browser.cjs` for live cross-tab marks,
disclosure/focus, viewport/theme checks, current-route navigation and
offline draft persistence. The existing `tests/navigation.cjs` traverses
all course chapter/reading routes and practice links.

See [#101 before/after Chromium captures](evidence/part-outline/README.md) for the comparable synthetic progress state.

## Named learning paths follow-up

See [the Contents discoverability package](learning-paths-editorial-decisions.md)
for the owner-reported architecture, SIMD and TinyDB discovery gap, the
current named path inventory, separate completion semantics and actual
post-deployment verification boundary.
