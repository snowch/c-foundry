# E3 — bounded IPv4 loopback TCP bridge

Refs #13, authoritative E2 spec 7366945701 and F5 architecture handoff.
This chapter follows the exact internal E2.4 candidate
`dfca588b96569f0a7f13afc208ccd26e80b96d7c`, reconciled to provisional #148 CI predecessor 5d2fc12,
retaining actual accepted #147 squash d511ae219 and earlier #139, #146,
#144, #145. The #148 predecessor is not accepted main; re-anchor to its
actual squash before publication. The combined E2.4/E3 candidate is local
and unpublished.

- Real POSIX AF_INET SOCK_STREAM: bind fixed INADDR_LOOPBACK in network
  byte order with port zero, discover nonzero assigned port by getsockname,
  nonblocking connection and finite poll, pending SO_ERROR check, bounded
  accept. Verify accepted source port matches our own client; a different peer fails
  rather than being trusted. This is fixture identity, not authentication. Listener,
  client and accepted socket independently owned; stop admission closes
  listener only. Exact independent endpoint checks verify actual ports,
  loopback addresses and nonblocking flags. No external address, listener
  on wildcard, configurable target, server daemon or concurrent timing.
- Reuse verbatim E2.4 portable 1–16 byte decoder in frame.h; source parity
  checker compares exact prior code. local.c/h common across all three
  lessons, framed.h common receiver across lessons 2–3, checked identical.
  Read timeout/error/attempt-budget results stay distinct at local_read,
  then group as TRANSFER_ERROR at the framed boundary; LIMIT_REACHED is the
  separate outer receiver bound. Real TCP transfer uses bounded read/write requests, actual positive
  offset, finite attempts and explicit half-close; no write/packet grouping
  or real-time guarantee. F5 will need its own explicit two-byte/128-byte
  transport contract, not a silently widened copy of this small protocol.
- Complete first frame retained when incomplete second payload reaches EOF.
  Reverse direction sends fixed rejection N, not rollback or a DB service.
  Actual separate oracle checks binary bytes, maximum total wire length,
  zero and overlong headers, truncated EOF and live timeout preserve prior
  complete output. Controlled acquisition, pending-connect and cleanup
  failures independently observe descriptor identities and restored signal
  disposition. Negative wildcard control is intercepted before kernel
  bind and cannot open non-loopback listener; no external connection.
- Three documented main.c literal edits, original examples, Run Only
  and actual learner-edited CLI in disposable copies; checker never
  rewrites learner drafts. Full multiple-file source selections and
  complete source mirrors; all POSIX runs require supported native or
  Browser Linux with loopback permitted, not the inline ISO C sandbox.
- Three custom accessible HTML state tables, stable visual decisions,
  independent transfer/completion, offline authored POSIX notes (not
  falsely claimed bundled manuals). Browser evidence is viewport emulation,
  not physical mobile verification or full guest acceptance.

Real guest GCC/Clang and cumulative restore remain required before
accepted integrated head. Local-only candidate, no remote publication,
no external targets, no performance or production network safety claim.
