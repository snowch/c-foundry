# Compact course tiles — matched browser evidence (#75)

Actual Chromium captures of the course route from `dist/`, fresh zero-marked contexts, light theme, CSS zoom 100%, default local fonts, same viewport and intended grid-top offset (12 px). No learner data. Before: main `ea5606a55696577e989dee91408c4b7360ba2f58`; after: compact card source in this change. The shortened desktop page reaches its maximum scroll position before the grid can align to 12 px. The tablet comparison uses effectively identical grid-top offset and two-column card widths (gap shrank from 20 to 12 px).

| Viewport | Before median height | After median height | Complete cards before → after |
|---|---:|---:|---:|
| 390 × 900 | 403.61 px | 180.86 px | 2 → 4 |
| 820 × 1000 | 403.61 px | 180.86 px | 4 → 9 |
| 1440 × 1000 | 405.77 px | 180.86 px | 6 → 9 |

- [Phone before](before-390.png) · [Phone after](after-390.png)
- [Tablet before](before-820.png) · [Tablet after](after-820.png)
- [Desktop before](before-1440.png) · [Desktop after](after-1440.png)

The responsive Playwright suite independently measures current card heights/visibility at six viewport widths in both themes and retains its actual screenshots/JSON in `test-results/`. These are browser/emulated measurements, not physical-device results.
