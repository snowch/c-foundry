# #104 — restore a genuinely cold locked Linux build

## Reproduction and bounded repair

The original #104 cache split [cold run 46542232397](https://github.com/snowch/c-foundry/actions/runs/46542232397/job/142283623149) missed its immutable input cache and failed inside `urllib.request.urlopen` with HTTP 404. Warm inherited exact-cache runs are not cold evidence. On 2 December 2026, independently probed all 22 pinned Alpine v3.23 x86 package URLs: 20 returned HTTP 200 to HEAD, two official URLs returned 404:

- `libffi-3.5.2-r0.apk`
- `libexpat-2.10.0-r0.apk`

The official current APKINDEX at that same release/architecture advertised `libffi-3.8.2-r0` and `libexpat-2.11.0-r0`. Replace **only these two** unavailable inputs; the actual new downloaded APK bytes match the following lock values and retain the needed SONAME major numbers. A SONAME match is not alone a compatibility proof.

| Package | Bytes | SHA-256 | Provided library | Exact corresponding aports recipe |
|---|---:|---|---|---|
| libffi-3.8.2-r0.apk | 17,252 | f91a7e786851d96e0740921906da96933ca48dd1c96036ee14808789d3343565 | libffi.so.8 | [64fe76624c3937bfeeccf8564323770759fa6e5e](https://gitlab.alpinelinux.org/alpine/aports/-/tree/64fe76624c3937bfeeccf8564323770759fa6e5e/main/libffi) |
| libexpat-2.11.0-r0.apk | 67,972 | 5622d0d96a72a1ec478c0995cdb7f400d9aae0b459562ce9a5ddbaf8c73f6065 | libexpat.so.1 | [e6cf53fbaa7a1a570c9e87289c437a98d76b0f98](https://gitlab.alpinelinux.org/alpine/aports/-/tree/e6cf53fbaa7a1a570c9e87289c437a98d76b0f98/main/expat) |

Both actual `.PKGINFO` records state x86 and MIT. Independently decomposed the three gzip streams of each APK (signature/control/data); verified the upstream RSA control signatures using the trusted Alpine key `alpine-devel@lists.alpinelinux.org-61666e3f.rsa.pub` from the **hash-locked base guest**, with `openssl dgst -sha1 -verify KEY -signature SIG CONTROL.gz`. Both returned Verified OK; the control SHA-1 matched the official APKINDEX Q1 values and the compressed data SHA-256 matched signed `.PKGINFO` datahash. Full package SHA-256 pins remain mandatory, no unverified fallback. Exact license/recipe metadata accompanies the new lock entries in the published build notices.

Existing `fetch()` already accepts only matching SHA-256, including cache hits. Preserve its retry count and failure behavior; add exact filename/URL/digest to the final error so a future upstream disappearance is diagnosable. Actual isolated function fixture with a local file: verified cache hit despite source removal, wrong digest or unavailable input fails with exact identity; corrupt bytes are not accepted. No moving-version lookup, automatic dependency update, relaxed checksum or new mutable cache output.

## Validation

First actual fresh worktree had no `.cache/local-linux`, no inherited generated root or image. Normal `npm run build` acquired the actual 41 locked input files from their sources and assembled/verified an actual browser Linux site in 35.051s wall locally. Independent full SHA-256 and optional byte-length recheck covered 277,803,157 bytes. This is an observed local cold input build, not hosted-runner timing or a claim of future source availability.

Add a small actual guest bootstrap test: Python ctypes callback `35+7=42` and expat SAX start-element callback parses literal `<item n="42"/>` as item/42. Unique complete command frame/status and exact independent outputs; executed in each existing C guest bootstrap (including both independent full shards). No existing checks, compiler flags, 42+8 TinyDB contracts or archive recovery altered. Real guest checks, exact site verification, platform and full hosted CI remain required.

This package repairs the current locked URLs; Alpine's rolling stable repository may replace other revisions later. Durable, content-addressed input retention (including licensing/source provenance, access and budget) remains a separate design/measurement question under #104; do not claim forever-cold reproducibility from one successful build or copy arbitrary old generated artifacts. No companion repo, workflow/gate, advisory selection, learner data or schedule changes. #104 remains open.

Actual local browser guest from the first cold build: ABI bootstrap passed in 12.577s framed stage; actual GCC TinyDB checkpoint 1 reference passed (53.418s), actual Clang checkpoint 2 reference passed (41.126s); GDB 16.3 and Python 3.12.16 started, guest symlinks resolved to libffi.so.8.5.2 and libexpat.so.1.14.0. Site fingerprint unchanged after tests. These are focused actual guest checks, not the full local 42+8 journey.

Rebuilt again with the final license/recipe lock metadata and exact error-reporting source in a fresh empty cache (previous disposable cache moved aside). Actual acquisition/build 34.957s; all 41 locked inputs independently rehashed. The deterministic source archive/manifest changed only for the edited build.py, not learner code; all four derived checks passed and authored audit ledgers unchanged. Full hosted cold-key behavior, full browser/guest matrix and exact integrated acceptance remain mandatory.

A durable follow-up should first review redistribution obligations and hosting/budget for the 22 rolling APKs (actual 136,611,873 bytes; the 19 base files are 141,191,284 bytes already pinned to immutable upstream commits). Prefer an owner-approved repository-scoped immutable/content-addressed bundle of exact, unmodified inputs with per-file lock digests, signed package/control/data proof and corresponding source/notice inventory, not generated runtime images or a mutable-version fallback. Test a genuinely empty cache with original rolling URLs unavailable, malicious/invalid archive path rejection, corrupt/missing package rejection and actual required full guest/restore gates. No release upload or external artifact publication made by this PR; a durable bundle needs reviewed provenance, distribution and cost decision.

Final cold-built site repeated the actual guest checks: framed ABI 14.500s, GCC checkpoint 1 reference 57.340s, Clang checkpoint 2 reference 49.005s, actual GDB/Python/library paths 15.437s, all passed; site fingerprint `e0401a93b1d28ad0f588343b0b33484741b859b8b7061937df26ef20bc593ed4` unchanged after tests. Local build used the accepted base commit identity before the implementation commit; full exact-head hosted verification remains required. Eleven existing CI mapping tests and all four deterministic artifact checks passed on the final source.
