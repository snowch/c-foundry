# Landing and part hubs: contextual editorial review (#13)

Baseline: `b98af1d5b2c249cb4b7fef1e92f26cdf245b1f19` (width slice). The ledger compares the actual route renderer, not just HTML placeholders. It includes the landing copy, titles, image alternative text and actual SVG labels, links and accessible labels, nine part overviews, their nine legacy `#/lab/N` aliases, every reading count within each part, chapter counts, per-reading mark and practice-mark labels, and representative destination states (fresh, unfinished, advance, wrap to an earlier gap, review, legacy saved exercise). The titles and links inherited from previously audited chapters are retained and checked against the curriculum; repeated occurrences and count states are not new independent sentence reviews. The component tests cover destination selection; shared header/drawer, setup, workspace, Browser Linux controls and recovery dialogs remain separate workstreams.

| Surface | Editorial decision |
|---|---|
| Landing and start action | Retain the small C program → TinyDB path and the existing machine execution link. Explain the nine-part hierarchy, recommend Part 1 for new readers, and distinguish self-entered reading marks from practice and transfer checks. A start/continue link is a navigation aid, not a mastery recommendation. |
| Offline note | Replace the obsolete claim that Browser Linux requires internet access. The self-hosted runtime is included in a **complete verified offline copy** (see [runtime guide](../browser-linux.md) and [offline design](../offline-update-design.md)). Tell learners to wait for the actual App status readiness message; external links still require a connection. The existing full guest check in the required workflow boots a fresh guest, restores an exported work archive and runs it after disabling the network. The new browser route test specifically exercises offline reading-shell reload, not a second full guest download test. |
| Parts 1 and 2 | Introduce documentation alongside writing/running C; name concrete pointer, memory, structured data and file operations. Do not imply prior programming experience for Part 1. The next part assumes preceding material, but no access gate is added. |
| Parts 3 and 4 | Describe growth with input size, not hardware timings, and explicitly say data structures are built and tested in C. |
| Parts 5 and 6 | Say bounded TinyDB components and database models; do not promise a finished SQL engine or physical storage durability. |
| Part 7 | Identify actual compiler differences, numeric limits and standards; portable file formats require explicit representations. |
| Part 8 | Identify Browser Linux and real C threads, not an inline compiler model or performance claim. |
| Part 9 | Describe bounded models for later integration, not production feature completeness. |
| Reading progress | Replace ambiguous “parts complete”, “lessons complete” and “Complete” with reading marks; practice marks remain independent. The rendered counts refer to the actual existing completion IDs and storage keys. |
| Existing navigation | Preserve canonical part and chapter paths, legacy aliases, link destinations, and previous/next sequence. Existing drafts and saved marks are not migrated or overwritten. |
| README | Replace outdated JSLinux x86-64/manual import instructions with the actual self-hosted v86 32-bit guest and automatic lab launcher described by the runtime guide. |

Verification: `node tests/course-hubs-audit.cjs` checks the current reconciled ledger, including four real-source mutation regressions and ledger-only invalid disposition, placeholder rationale and duplicate-key regressions; `--baseline` additionally compares every original field to the exact baseline. The Chromium test visits the actual landing, every part, legacy aliases, all reading links and progress at four viewport widths and both themes, checking touch, focus, cross-tab progress, retained drafts and offline shell navigation.

### Compact overview tiles (#75)

The course grid opts into a compact renderer; the default shared helper and
part-detail summaries/prerequisites remain intact. The part number and title
name the single native link covering each card. Short topic phrases, the
chapter range, total readings and current reading marks describe the link;
screen-reader-only context distinguishes reading marks from mastery. The
visible overall counter and per-card counters are shorter without changing
the completion keys or formulas. Progress-driven refresh restores the same
focused card without moving the viewport. The ledger re-reconciles the
actual rendered labels, links, descriptions and every attainable count
against the original baseline; no independent new judgment about inherited
chapter titles or progress-state repetitions is implied.

Matched Chromium measurements at a fresh zero-marked 820 × 1000 CSS-pixel
viewport, scrolled to the grid with the same 12-pixel offset: previous median
card height 403.61 px (376 px wide), current 180.86 px (380 px wide, due to
smaller inter-card gap), a 55.2% reduction. Four complete cards before; nine
after. At 390 × 900, four versus two; at 1440 × 1000, nine versus six (the
shorter page cannot scroll the grid to the same top offset on desktop).
These are Chromium measurements, not a physical tablet observation.
`tests/course-hubs-browser.cjs` retains responsive screenshots and geometry,
checks six viewport widths and both themes, accessible names/descriptions,
keyboard/touch, body/title navigation, CSS zoom, exact destinations and
progress/aliases/retained drafts/offline shell. Prerequisites remain on each
part detail route; no course content or runtime changes.

## Overview follow-up (#84)

The nine core parts, actual reading counts, resume destination and saved-work links remain unchanged. The repeated hierarchy explanation is removed; the distinction between reading marks and practice/machine transfer checks remains in the Start/Continue accessible description (and the core cards' accessible reading-mark context). The shorter offline note retains the exact App status ready message and links to setup. The built-in Command workspace and Browser Linux retain their distinct existing footer navigation; another duplicate tools block is unnecessary.

The five optional companion tiles are separate from the core grid. They use one native link per tile, identify online/new-tab behavior in both visible text and accessible descriptions, and do not claim completion or offline availability. The URLs below returned HTTP 200 and were checked against the actual course title and introductory prerequisites on 2026-11-29. Preparation is a suggestion, not a progression gate.

| Live course | Verified scope and recommended preparation |
| --- | --- |
| [Systems From Scratch](https://snowch.github.io/computer-systems/) | C and machine execution/performance; basic programming control flow and functions, local setup for running. Suggested after Part 1. |
| [C Linux Systems Lab](https://snowch.github.io/c-linux-systems-lab/) | Linux files, processes, memory, threads; basic C including pointers and arrays. Suggested after Part 2. |
| [C Network Programming Lab](https://snowch.github.io/c-network-programming-lab/) | Sockets, TCP, UDP and framing; basic C including pointers, arrays and return values. Suggested after Part 2. |
| [xv6 Lab](https://snowch.github.io/xv6-lab/) | A teaching operating system in C; ability to read basic C functions, variables and loops. Suggested after Part 1. |
| [Introduction to Linux Device Drivers in C](https://snowch.github.io/c-linux-device-driver-lab/) | Kernel interfaces using synthetic devices; basic C, file descriptors and processes. Suggested after C Linux Systems Lab. |

Matched Chromium full-page screenshots and raw geometry are in [evidence/overview-companions](evidence/overview-companions/). Static site, fresh isolated zero-mark contexts, fonts ready, light theme, same viewport and initial scroll position; no physical tablet is claimed. Grid top is measured in CSS pixels from the document top.

| Viewport | Before | After | Earlier |
| --- | ---: | ---: | ---: |
| 390 × 900 | 1435.4 | 1216.3 | 219.2 px |
| 820 × 1000 | 1064.5 | 976.0 | 88.5 px |
| 1440 × 1000 | 1179.8 | 1011.9 | 167.9 px |

The responsive browser regression additionally exercises both themes, 320–1440 CSS pixels, native link accessible names/descriptions, new-tab navigation with an intercepted HTTP response, core routes and aliases, cross-tab marks, retained draft and offline shell reload. The five real destinations were checked separately, not replaced by network dependencies in CI.
