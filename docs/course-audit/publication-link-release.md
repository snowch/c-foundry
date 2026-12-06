# G — immutable publication links (bounded correction)

Refs #13 ([rendered-course finding](https://github.com/snowch/c-foundry/issues/13#issuecomment-7424823583)).
Original accepted starting main: 079eb4d27ac28fe767aa831a2beca1a3c78f9cda.
The same fix was prepared and independently reproduced on the lesson-navigation
integration tree e663a4c1c993a04c748325d03bab4dcae713d8cf (provisional #147).
It is now layered on E2.4/E3 with the actual accepted #147 squash
d511ae219f9eacf96932846452ba4c89f03168d3 as ancestor, so the new OS
lessons link learners to the correct immutable native source download.

The build already pins relative static HTML links to the release fingerprint.
The course presentation layer used to prepend the same release path to these
links again, making the displayed Browser Linux source archive and runtime
notice destinations invalid. A separate route-rendered manual link is not
present in the static markup and still needs the same immutable prefix.

| Actual learner action | Independent acceptance |
|---|---|
| Direct Browser Linux load and Home → Browser Linux | Actual production-built Chromium href has exactly one current immutable prefix in the absence of a service worker; actual HTTP GET returns 200. |
| Download course source | Actual download filename and bytes equal the source bundle; response size and SHA-256 agree with both the release manifest and the source archive manifest. |
| Open Linux runtime notice | GET succeeds and returns licence/source text with the exact current release identity. |
| Open printf(3), then return to Browser Linux | Newly rendered manual source/licence links are pinned to the current release; hash-based navigation is unchanged; static links do not gain another prefix. |
| Save offline copy and disconnect | Actual browser offline mode, fresh controlled page and route transitions retrieve the same archive, notices, dynamic manual bytes and source manifest; existing lesson draft is preserved. |

The duplicate-prefix negative control asserts the exact path contract and actual
404 in an uncontrolled browser. The same production browser test was run on the
unmodified original accepted main and provisional integration builds and failed
on the displayed double-prefixed archive destination before repair was applied.

No worker/cache protocol, release fingerprint selection, course content, guest
runtime, or learner backup/restore behavior is changed. This is not a complete
G runtime/discoverability review, a new public deployment check or physical
device verification.

## Actual offline source download activation

Follow-up under the same #13 Package G finding, reviewed on corrected #150
`b703622b50dd3f213fd20d1bf18e0dbd39104df9`. The earlier offline acceptance
above checked the actual displayed URL using a page fetch, but that did not
exercise the browser's native download navigation. On that source, the
learner saved a complete fixture with **Save offline copy**, the independent
HTTP probe changed from 200 to `ECONNREFUSED`, and a fresh controlled Chromium
page still fetched and verified the archive. Activating the actual link on
that page emitted a download with the expected filename, but its download
failure was `canceled`; no file was saved.

On a controlled published page, ordinary link activation now fetches the
displayed release-pinned archive and its source-bundle manifest through the
service worker. The link must match the release directory of the running
Browser Linux script. Both payloads must independently match the byte lengths
and SHA-256 receipts in the release-pinned HTML. The builder derives those
receipts from the exact bodies used for the fingerprint and release manifest;
it does not copy the source manifest's claims or construct a second release
identity. The page additionally checks the source manifest's stated archive
identity before requesting a Blob download with the existing filename. This
also protects a newly published page still controlled by an older worker.
The current worker verifies these two pinned cache reads against the saved
receipt for the requested release, using the same exact-hash repair path when
bytes are missing or do not match. Other non-navigation cache reads, release
selection and worker update coordination are unchanged.

The visible status asks the learner to check their
browser's downloads; it does not claim completion. Failed verification or
retrieval does not steal focus and leaves the link retryable with an accessible status
suggesting reconnection and App status repair. Uncontrolled online pages
retain the native anchor, and the immutable href is never replaced by a Blob
URL or an unversioned alias. Modified/native link actions are unchanged.
The adjacent note distinguishes the original course files from learner drafts
and Linux work backups, and tells learners no guest startup is needed and
that saving this version in App status enables offline downloads.

The existing wired `tests/publication-links-browser.cjs` now also checks:

* Uncontrolled online click and controlled online keyboard activation.
* Fresh refused-origin saved page, 390 × 844 touchscreen activation, then
  keyboard activation after visiting a manual and returning to Browser Linux.
  Actual download completion, filename, and bytes must match the current
  source archive, as well as the separate release and bundle manifest checks.
* Same-length archive corruption, a distinct internally valid tar/manifest
  pair replacing both current saved entries, and a missing saved archive,
  with the origin still refused, produce no download and accessible retry
  feedback while retaining focus and the immutable link. The test also
  feeds the actual stale cached pair to the real click handler using the
  earlier worker's unverified cache-hit behavior: the independent page
  receipts must still reject both successful responses. Reconnection to the
  same origin repairs the missing archive and corrupt manifest and allows
  retry without a page reload; the lesson draft remains intact.

Local acceptance used the real publication builder over the source-only
`dist/` fixture with the exact generated runtime provenance notice; it did
not assemble or boot the large Linux guest, exercise its work-archive export,
test other browser engines, or deploy the public site. The ordinary
`test:browser` build path continues to exercise the test over the complete
production-built site. The optional course source download is distinct from
Browser Linux's learner-work backup, which is unchanged.

An additional local rolling-publication probe kept the actual predecessor
worker from corrected #150 active while a newer worker waited on an open
earlier tab. The new page staged its current release, then its two saved source
records were replaced with the genuine, mutually consistent accepted #149
archive/manifest from `88aa5dd9cb3f97acfaa0d156739effb4bffdbc3a`.
With the origin independently refused, direct fetches through the predecessor
worker returned 200 and the earlier archive SHA-256
`195e5a5ab8333816eef0e96c080c788bd1c141a1fd5d3e64f96bd4a48e2af40e`,
not the current `9edc6547e5208e9dc6a88266ac1fa0544c09821d0f227cbd6c5c7dd6423a770f`.
The new page's keyboard action refused the pair without a download and kept
focus. Reconnection and the actual **Update offline copy** action repaired
the staged current release; the same newer page then downloaded the exact
current bytes while the predecessor worker still controlled the open tabs
and the earlier lesson draft remained intact. This probe is local source-only
evidence, distinct from the history-independent required browser regression.
