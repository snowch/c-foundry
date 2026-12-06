# #160 actual Browser Linux GDB stepping is externally blocked

## Scope and conclusion

The actual read-only guest experiment established working PTY setup and a live
static source breakpoint, but **not live single-stepping**. The same exact
v86 package that supplied both runtime binaries explicitly documents missing
single-step CPU functionality. This is sufficient to treat full browser
guided GDB as an external emulator capability blocker rather than repeatedly
retrying the same lesson or adjusting the source fixture. The browsers' tests
have not qualified GDB workshops, and neither the owner issue nor the
acceptance criteria should be closed. No new source candidate, emulator
change, production init change, hosted rerun, remote mutation or fake Step
implementation was prepared/executed in this follow-up.

This identifies a concrete missing capability in the exact runtime, not a
proved instruction-by-instruction root cause of the SIGSEGV. The particular
signal might involve additional GDB/emulator/kernel interactions. No
vulnerability, invalid-address test, attack reproduction or exploit is
required to establish the limitation.

## Actual guest evidence

Read-only actual [run 47697708724](https://github.com/snowch/c-foundry/actions/runs/47697708724)
candidate `3bb12fcb2552eb6549b65edf5022168fdddb6423`, exact release
`6ef43ade2bd59a9e266f15c3f59b28337414a290ec91c3c16ef33455687781bc`.
Raw artifact `/workspace/scratch/sol226-160-guided-debugger-pty-16008400293.zip`
(23,770 bytes), SHA-256
`1b51a01b068a8d98c67db7909aaf7a7475c1503d78aff49540cd26545e1ff3b0`,
matches the independent artifact upload digest. Its `release.json`
SHA-256 is `693baaba70394b8f92a807c4693cf2f42fe5a6f0e3ce1514c848cbbb617fe5b6`.
Independent terminal review:
`/workspace/scratch/sol226-160-gdb-pty-independent-review.md`;
issue [#160 CHANGES_REQUESTED](https://github.com/snowch/c-foundry/issues/160#issuecomment-7464414121).

The exact source identity, i586-alpine-linux-musl GCC, GNU GDB16.3 and
full pinned runtime passed. Distinct current framed results:

| Actual guest phase | Exit | Evidence |
|---|---:|---|
| Source/compiler identity | 0 | Five exact source hashes, actual compiler/GDB |
| PTY before | 0 (diagnostic) | devpts registered; /dev devtmpfs; ptmx char5:2; /dev/pts and its ptmx missing; actual openpty ENOENT errno2 |
| Conditional ephemeral devpts mount | 0 | Actual new /dev/pts/0, raw master→slave AND slave→master roundtrips true |
| Static GDB protocol | 1 | Actual line 10 stop and values, then GDB source Step failed |

The worker's actual captured MI frame identifies basics line 10 in i386
inferior; actual MI evaluate replies give count=3, i=1, total=0,
values[0..2]=4,8,12 and values[i]=8. The exact test accepted the initial
live breakpoint, then `-exec-next` token21 reports running before actual
`signal-received SIGSEGV`, at main line 15 with arguments inaccessible.
The worker emitted failure phase inferior-wait, compiler exit0,
and GDB exited cleanly (MI token22). Only the environment receipt of
the eleven required named GDB receipts was emitted. No guest protocol
PASS; an old breakpoint declaration or a working PTY is not a Step.
The earlier dynamic guest SIGSEGV remains unresolved too.

## Independent exact emulator package provenance

The actual guest release receipt records these shipped runtime bytes, not
only package names:

| Asset | Bytes | SHA-256 |
|---|---:|---|
| linux/runtime/libv86.mjs | 359819 | f9f3b4cae7dafb882e10e51aae9137ec52d5aed5ffbc9026f9081c73bbaae4c8 |
| linux/runtime/v86.wasm | 2007347 | 2f0c4150f266415b754a84a32e6f8e4c975a1d3abb94c78b047fa30027db1ef1 |

The official [npm v86@0.5.473 version metadata](https://registry.npmjs.org/v86/0.5.473)
points to [the exact published tarball](https://registry.npmjs.org/v86/-/v86-0.5.473.tgz)
(4,218,519 bytes, SHA-256
`364ab67a68c1d83646e2ddf7caf73c24574694a132b2b43689ad0f72e7242636`).
Independent read-only retrieval verified the published SHA-1
`281e7ced57fba1ee57de35a4e6700fc0f8508f52` and SHA-512 SRI
`sha512-mNHB0DXDmfxn0CrlqCmlgMR1W7aKuD+sHmSctLcTROOwpOvbE4qsAhmaE6Vy+riQfcE4PfA2xvW59/ZXsYnHNw==`.
Both archive members `package/build/libv86.mjs` and
`package/build/v86.wasm` match the actual release receipts exactly.
Direct locally retained runtime bytes were also compared byte-for-byte
with the package. This anchors the package documentation to the exact
runtime tested, not an assumed current upstream version.

That SAME package's Readme.md, 11,551 bytes, SHA-256
`3b580d883b88ad6c22e00dd74bafed216aa44eed134690541770ab5a183b6c16`,
line 11 explicitly lists among unimplemented CPU features
“Single stepping (trap flag, debug registers)”.
The [upstream v86 README](https://github.com/copy/v86/blob/master/Readme.md)
continues to list it. In [open upstream GDB SIGSEGV issue #278](https://github.com/copy/v86/issues/278),
the maintainer explained that v86 supports software breakpoint traps but
does not implement normal trap-flag single-step behavior/debug registers.
Other reports of failing GDB continuation corroborate the known problem,
but are not exact candidate tests and do not prove our signal mechanism.
No attempt was made to reproduce their crash examples.

Reproduce these exact comparisons, without a guest or build:

```sh
python3 /workspace/scratch/sol227-160-gdb-v86-exact-provenance.py
```

This verifier reads the immutable actual ZIP, validates its release/runtime
and framed PTY/MI receipts, fetches only the fixed public npm metadata/package
into memory, validates published package integrity, hashes two members and
checks the documented missing feature. It never extracts or executes
downloaded code. It does not run a debugger or VM. The resulting actual
receipt is `/workspace/scratch/sol227-160-gdb-v86-exact-provenance.json`.
No remote writes.

## Why not change Step, flags, or rerun?

Source-level GDB Step/Next on x86 can require hardware single-instruction
stepping. Even Continue past a software breakpoint can require a real step
over that instruction. A software breakpoint may therefore be observed
successfully even when reliable continuation/step is not available.
Compiler optimization, debug info, PIE or static/dynamic linking do not
add CPU trap-flag/debug exception semantics absent from the emulator.
Static linking allowed the observed initial source stop, not the Step.
A replacement based on scripted next-line/temporary breakpoint arithmetic,
source replay or guessed values would be a different/simulated behavior,
particularly for branches, calls and loops; it would not satisfy literal
live GDB. Do not replace the failed `-exec-next` oracle with a canned output
or count breakpoint creation as a live stop. Remain blocked on the exact
eleven-receipt test; do not repeat an already-failed qualification run merely
to demonstrate a missing feature the exact pinned package acknowledges.

## Optional future local capability-gate design (not implemented or run)

If a different emulator is selected, **before** a full course build/guest
qualification use a small benign fixed arithmetic child in that disposable
test VM. This capability gate is a future design, not additional actual
evidence for the current VM:

1. Ordinary execution of the same self-owned test child returns the expected
   arithmetic result and normal exit. Distinguish static and dynamic direct
   execution if the candidate runtime offers both.
2. Two fresh self-created children only: tracing relationship declared by
   the child and parent; the child stops at a known harmless software
   breakpoint followed by one fixed no-op and the same arithmetic. The
   first test uses normal Continue and must reach expected exit.
3. The other child uses precisely one real OS debugger single-step from
   that known point. Require a real trace trap with the expected one-instruction
   PC advance (read-only register inspection) and normal completion.
   Report actual stop kind, exit status and cleanup. A timeout, normal exit
   without expected trap, unexpected stop or signal is capability failure;
   never simulate the trap. No arbitrary target, address selection, register
   edits, privileges, vulnerability test, crash induction, or attach to
   another process. Bounded deadline and cleanup of only the spawned child.
4. Separately use fixed real GDB/MI on the benign actual fixture: ordinary
   no-breakpoint native execution, actual first source breakpoint, then
   distinct fresh Continue and instruction-step diagnostics; preserve actual
   stops/values or failure. This can distinguish kernel/emulator stepping
   support from GDB or source-level step logic. A static/dynamic comparison
   measures runtime-loading differences only; it cannot substitute for the
   single-step check.
5. Even after a successful capability gate, require unchanged all-eleven
   exact workshop receipts (both real workshops, before/after, repair and
   fresh reopen, restart and cleanup). Maintain separate failure evidence.
   No hosted rerun or raw capability experiment was executed in this
   follow-up because exact upstream provenance and actual evidence suffice.

## Honest supported path and future browser requirements

The independently rerun **local actual Linux GDB16.3** host path is
currently verified: static all-eleven receipts passed on the latest
diagnostic source, including real source stepping and TinyDB repairs/reopen.
The earlier host dynamic and static suites both passed too. Evidence:
`/workspace/scratch/sol226-160-gdb-pty-host-static.log` SHA-256
`c7e68f345be53a999fe45ce662f4ba0cefa30cf931ac5f8c0760cfc80ad9505d`;
independent `/dev/shm/independent-226-gdb-static.log` SHA-256
`7da36b481677fd85c78c4f361c2003971c8e17138723154768c6fe024ba69d65`;
earlier dynamic `/workspace/scratch/sol224-160-gdb-host-dynamic.log`
SHA-256 `bcca4f699cb4e1b606861a82b067105e873818461c93cd8e212ad018eaba9e2e`.
Use the existing optional workshop GDB commands on regular Linux/WSL (or
the already documented ptrace-permitted course container); the actual
Linux host is what was proved, WSL/container availability is conditional.
This does not satisfy the owner's phone/tablet in-lesson browser goal.
That goal stays open; the other native editor routes can progress
independently.

For genuine browser-local GDB workshops, choose a browser execution
environment whose exact pinned CPU emulator provides actual single-step and
debug exception semantics through Linux ptrace (or another independently
qualified actual debugger substrate). Validate PTY and capability gate,
exact GDB/MI source stops, all eleven receipts, repaired reopen and
cleanup under that runtime, then private transport, lesson UI, phone/tablet
accessibility, browser-local/offline behavior and full release regressions.
A different VM or actual remote debugger is an architectural choice requiring
separate review, performance/storage/offline and privacy tradeoffs;
a remote server is not the existing self-contained browser model.
Do not claim any alternative browser engine qualified yet. No production
init, canonical workflow, lesson or emulator changes in this handoff.
