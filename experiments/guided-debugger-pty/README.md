# Actual GDB PTY diagnostic experiment (read-only, separate branch)

The previous exact actual guest run 47695683584 failed its first debugger
open with ENOENT before any MI transcript, after passing exact build, source,
GCC and GDB identity. This follow-up imports the exact combined base, the
two prior debugger bundles from immutable previous launcher commit
f3ef3426ac7eab73471bbd443f37eadba1fb2811, and one exact correction bundle.
All eight bundles, parts, offsets, hashes, commit/tree/parent identities
are locked. It is a **new experiment**, not a rerun, target push, production
init change, required CI change or deployment.

The exact source init mounts devtmpfs but no devpts. Pinned kernel bytes
include devpts/ptmx driver diagnostics, but actual mount state remains
unconfirmed. The fresh actual pinned browser VM first frames a read-only
PTY probe recording device nodes, filesystem support and mount table,
boot/workspace identity, openpty errno or real two-way raw PTY roundtrip.
The only allowed remediation is the explicit fixed ephemeral guest devpts
mount if the exact before evidence shows the missing mount: devtmpfs on
/dev, registered devpts, expected ptmx, no conflicting mount or node,
ENOENT/ENODEV from openpty, exact guest identity. A separate framed stage
rechecks preconditions before the mount, captures exit/stdout/stderr and
actual successful roundtrip after. All unexpected conditions fail closed.
It never modifies production init or a host mount; test VM is disposed.

Only after actual PTY readiness run the same eleven exact structured
GDB/MI receipts independently verifying live stops, values, repair/reopen
and cleanup. A new unexpected worker failure receipt includes phase,
errno, compiler output and MI tail; an empty MI transcript is not a
diagnosis and generic PASS/banner cannot qualify an inferior. Prior
dynamic SIGSEGV remains unresolved; no static success claimed until actual
receipt validation. All failure evidence remains available as artifact,
not a site. No UI, phone/tablet flow, offline support or rollout claim.

Run only on refs/heads/experiment/216-guided-debugger-pty-feasibility
in snowch/c-foundry. Workflow uses read-only contents permissions,
credential-free exact fetch/import, existing input restoration, no cache
save and the same exact full guest build and Chromium setup as the prior
experiment. Publish these six launcher files only after independent
review and owner authorization; never push the imported target.
