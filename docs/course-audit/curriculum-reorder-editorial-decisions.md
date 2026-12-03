# SIMD before Advanced TinyDB — current-version curriculum reorder

Owner direction in [#13](https://github.com/snowch/c-foundry/issues/13); dependency [checkpoint 9 acceptance](https://github.com/snowch/c-foundry/issues/13#issuecomment-7386287839), merged #130 at `8613865a8896dd4dae96d23f262515fb22809852`. The canonical course now places SIMD programming in C directly after concurrency, and Advanced TinyDB directly after SIMD. There is no empty Performance engineering part; that belongs between these paths only when its actual material is implemented. Parts 1–8 and their chapters remain in the same order.

| Chapter ID | Previous | Current |
|---|---:|---:|
| simd-lanes | 45 | 39 |
| simd-compiler | 46 | 40 |
| simd-memory | 47 | 41 |
| simd-reductions | 48 | 42 |
| simd-layout | 49 | 43 |
| simd-selection | 50 | 44 |
| simd-dispatch | 51 | 45 |
| richer-queries | 43 | 46 |
| multi-client | 39 | 47 |
| isolation | 40 | 48 |
| snapshots | 41 | 49 |
| maintenance | 42 | 50 |
| reliability | 44 | 51 |

The Part 9 learning outcomes refer to arrays, unsigned arithmetic, alignment and C guarantees. Part 10 explicitly depends on the working first eight TinyDB modules, concurrency and SIMD. A real checkpoint 9 link is first in its introduction; the first chapter is richer-queries, which explicitly instructs learners to implement the copied ID/score snapshot and inclusive filtering before the independent query experiments. The query practice revisits that same implementation, never a replacement engine. Core TinyDB checkpoints 1–8 remain reachable without SIMD. Actual C contracts and expected program outputs are unchanged.

The numeric authored filenames `dist/part9.js` and `dist/part10.js` are source provenance, not display ordinals. `authoredLessons.sourcePart` resolves chapter membership in these source modules. The generator records the real source in native chapter guides, and the audit collector uses the current source identity while retaining historical source identity when reading the old revision. This is not a legacy URL or learner-state migration. SIMD transfer feedback uses semantic chapter identity, not numeric part index. PART=9 now selects SIMD examples and the independent supplemental SIMD checkers; PART=10 selects Advanced TinyDB examples. The numbered source/workspace guides and README are synchronized; no C or header bytes changed. Regenerating the native readings also catches up a few generated example guides to already-accepted explanatory machine-model sentences (execution/5, threads/1, coordination/2, atomics/2–3), not new lesson content.

The chapter ledger files follow current ordinals; original sentence IDs, original text, baseline commits and rationale records are retained. [The exact predecessor delta](curriculum-reorder-delta.json) records 64 changed audited fields against accepted main: current titles of practice/next destinations, changed numeric cross-references, actual command labels, the checkpoint-first orientation, and the native/tool source references. `node tests/course-audit.cjs --reorder-baseline` compares every chapter's complete current inventory with that predecessor and verifies the complete delta. The ordinary audit checks current ledger and delta replacement fields. The shared hub, manual, navigation and Linux editor ledgers are regenerated from their existing baselines; historical original rows remain attributable. Current source mirrors and course archive are regenerated from authored content rather than edited by hand. Coverage is still 51 chapters, 242 topic readings and 60 practice IDs, not a claim of mastery.

Independent acceptance uses explicit literal part and chapter ordering in the navigation browser test, actual route destinations including the entry to checkpoint 9, exact registry progress ID uniqueness, both themes and four viewport widths; checks all chapter/lesson/practice boundaries, keyboard and persistence. The named-path suite verifies the architecture paths, 9 project checkpoints, 7 SIMD chapters, 44 px targets, touch/keyboard disclosure, independent completion and current offline behavior. The local native part commands check actual C originals and SIMD independent literal edits/fallback/mutation controls with GCC on the available target; hosted same-head CI remains required for Clang, platform portability, guest recovery, current browser matrix and all aggregate gates. Neither physical mobile UX nor hardware-speed claims are established here.
