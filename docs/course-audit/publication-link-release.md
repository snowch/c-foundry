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
