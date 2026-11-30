# Expandable course contents (#101)

Comparable Chromium screenshots of the actual course contents panel on
`#/chapter/control-flow/5`, in a fresh isolated context with the first three
Part 1 chapters marked complete (16 of 26 readings). The current chapter is
decisions and repetition. No learner storage was accessed.

- [Before, 820 CSS px](before-tablet.png) — merged #100 baseline
  `2a201161b158269aa73f993bc65117c0276fe9e7`, native select closed.
- [After, 820 CSS px](after-tablet.png) — all nine part summaries, actual
  titles and counts, and the same current chapter and lesson visible.
- [After, 390 CSS px](after-phone.png) — restrained nesting and wrapped
  labels preserve the full lesson and practice rows.
- [After, 1440 CSS px](after-desktop.png) — same structure on desktop.

These are element screenshots from headless Chromium at specified CSS
viewport widths, in light theme; not physical Android device captures or
screenshots of the operating system's native popup. The browser tests also
check dark mode, 320/390/768/820/1280/1440 CSS px, 640 CSS px as the
layout-equivalent of 200% zoom at 1280 CSS px, keyboard, touch,
cross-tab progress, and fresh offline reload. The compact landing grid
and existing native C lesson/practice contents are unchanged.
