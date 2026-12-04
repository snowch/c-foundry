# G2 — runtime recovery modal focus and save status (bounded slice)

Refs #13. Scope: the shared inline compiler recovery modal mounted by
`dist/course-controls.js` on current reading/workspace routes. This is not
the remaining full runtime/status/offline audit. The actual prior component
lost keyboard focus when the active Reload lesson button became disabled
during an asynchronous save (Chromium focused-button assertion failed).

| Current state | Field/role | Review decision and reason |
|---|---|---|
| Open | alertdialog, title, description | Retain labelled title and focus it. Explain that save is attempted and reload is cancelled if saving fails, rather than promise persistence before the result is known. |
| Pending save | Reload lesson disabled, Saving work…, role=status Saving work before reload… | Move focus only when Reload lesson is the focused action; keep Stay on lesson usable; announce progress to assistive technology. |
| Save failed | role=alert Reload cancelled: reason | Preserve error and retry action; clear progress, retain the active lesson. |
| Stay/Escape | dialog closed, original action focused | Cancel pending navigation; ignore stale save completion. |
| Reopen while earlier save is pending | Waiting for the previous save to finish… | Disable repeat reload until the previous promise settles, then restore retry; no success mark. |
| Another modal active | pending recovery, no interrupt | Retain deferral until the existing modal closes; do not save/reload from a hidden queued dialog. |
| Successful save and reload | Reloading lesson… | Only request navigation after the matching save resolves; existing real reload/draft checks remain. |

Actual Chromium component fixture with controlled promises: keyboard
focus and wrap, storage veto, Escape/stale completion, queued modal,
responsive width and touch action; test is integrated into the existing
required background-handoff browser command. Existing shared real runner
failure, app/offline, and draft save/recovery tests are retained. This is
viewport/browser evidence, not physical device or screen reader use.
