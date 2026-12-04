# C Foundry #142 implementation evidence
- Baseline main: c3cf9306f5efc8ec986157fb3a2e9448b8eca67c.
- Isolated published topic branch: ux/142-compact-status-badges.
- Exact candidate: 6d3460723e0d8eeb43acedfe447d2852a4e5cd5c.
- Built release: 43c6d84a957c66e8bbb42ab89b40f5a96bcb56bdac50213f1405b14120ea9acc, 259 verified files / 248,776,530 bytes.
- Before/after: actual rendered Chromium header crops at 320, 360, 390, 768 and 1440 CSS px in light/dark. After shows the actual ready compiler and genuinely verified current-version offline copy, not synthetic state injection. Additional crops capture true initialization, real program running/cancel, normal ready, local learner compile error, actual worker HTTP503 failure and recovery, interrupted/offline download publication pause/resume and corrupt-copy repair. Workbench screenshots preserve local diagnostic/result detail.
- Actual Chromium zoom: isolated persistent profile, browser Settings > Appearance > Page zoom 200%, 720 CSS px / DPR 2 in 1440 px surface, both themes, CDP full surface capture and no overflow. Keyboard and touch browser automation and reduced-motion checks; no physical device claim.
- Focused browser suite passes on exact head. The existing full shared-browser suite also passes on exact head, including warm inline/multifile/workspace execution, fresh offline compilation, 265 reading routes, responsive routes and themes, recovery, first-use and idle release.
- Navigation ledger generator + mutation checks, coverage report, CI-plan tests and deterministic derived artifact negative controls pass. Full npm test initially stopped on the intentionally new static accessibility attrs absent from historical ledger; official generator and coverage reconcile the six added fields; remaining static checks underway.
- No PR, hosted CI, independent approval/merge, or published GitHub Pages claim: #139/#140/#141 occupy the mandatory three-PR slots. See issue #142 coordination comment #7419577291.

## Integrated current PR #143 evidence — 4 December

The prior prepared candidate `6d3460723e0d8eeb43acedfe447d2852a4e5cd5c` has now been conflict-free integrated with the independently accepted #140 main `e21ad74d859a1b42405875e4e5f58b9c068b0e5b`. Current exact [PR #143](https://github.com/snowch/c-foundry/pull/143) head is `b5f84aab8b9a92e5eab64c73b3f5393b97ca1dd5`. [Exact hosted required CI](https://github.com/snowch/c-foundry/actions/runs/47396979257) was queued at issue; pending is not approval.

- Integrated release identity: `ab3a3b0bf252c2518b2fa4e25692632d3475fd8d4cbad577c76c355e95fe7b8a`, 259 verified files, 248,777,037 bytes. Required guest archive regeneration matched tracked bytes.
- [Exact-head actual browser evidence](integrated-b5f84aa/) includes representative light/dark responsive crops, actual transitions and workbench feedback, actual Chromium Settings 200% zoom (DPR 2, 720 CSS px, no overflow or overlapping 44px controls). Exact focused and existing full shared-browser tests and incoming #140 runtime recovery focus fixture all pass.
- Previous exact candidate full static command set now completed after official six-field navigation ledger reconciliation and 52-command continuation (exit 0; `logs/static-remainder-complete.log`). No full static rerun on integrated merge claimed; source-specific new-head checks and hosted full required gates cover integration.
- Baseline captures were made against the original `c3cf9306f5efc8ec986157fb3a2e9448b8eca67c`; accepted #140 only changes separate runtime-recovery code/CSS, test and audit files, not the original global header.
- No physical-device validation, independent approval, merge, or published-site claim. Evidence-only branch does not change PR head.
