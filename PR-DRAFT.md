# Adopt compact global tool status indicators (#142)

Refs #142, related #13.

## Scope
- The existing Code runner and Offline controls share a 24 px tool icon with a 15 px circular lower-right badge, 2 px surface border and 11 px shape. Labels stay single-line; neither control gains a tab stop or loses its dialog or hit area.
- The shared inline compiler's *availability* drives neutral/busy/ready/unavailable. Learner compile errors retain a warm ready compiler; normal runs return to ready. Stop and idle release really terminate the worker and go neutral. The separate Browser Linux guest remains local and does not affect the header's compiler indicator.
- Offline status is verified current-version copy availability, not online connectivity: blue while transferring/verifying, amber when a transfer is paused, green only after actual verification, red for genuine unavailability or a damaged copy, grey when not saved. Existing offline/update dialog actions and local detail remain.
- Accessible state via existing control name and concise announcements, shape not color alone, reduced-motion support. Permanent UX and runner docs updated; derived course archive includes the revised docs.
- Dedicated real Chromium regression registered in existing shared-navigation-browser CI journey.

## Coordination
Deferred PR creation respects epic #13's three-open-PR cap. Existing #139/#140/#141 keep their slots and ownership. Candidate source files are disjoint from their current changes except the required generated course archive/manifest (derived from permanent documentation), which must be regenerated after integrating accepted main. No guest runner implementation changes. No self-approval or self-merge.

## Evidence
Local build, regression logs, before/after header and workbench screenshots, real state mutation history and exact release identity are retained with this draft. This is implementation evidence; not independent review or a published Pages verification. Before opening PR, rebase/integrate current main once a legitimate slot is free, regenerate the archive on that base, rerun all affected checks and refresh exact-head evidence. Request independent review only under the current authorized handoff protocol. 
