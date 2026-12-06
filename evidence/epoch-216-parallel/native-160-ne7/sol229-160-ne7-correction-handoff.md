# #160 NE7 — exact curriculum clarification successor

Base/sole parent 31bf969b5ac62a824f865e44e986004508aed1e5 (tree c1f45bb1aa34978a3c825f6635530be9ac89ddc7), originally based on b699ed46978451e6c87c44fb29e50ea258e7a06d.
Successor a0a7a09a632ec7255f360c42e2d02b8f58b23aca, tree 16464171c551f509dfd9e7faa70f0d8454da7551.
Verified incremental sol229-160-ne7-correction.bundle, requires exact original NE7 prep 31bf969. Independently received from preserved predecessor-only object fixture and matched exact tree/commit. Existing deep alternate-store warnings are inherited; operations completed successfully.

Implements only the three mandatory clarity corrections in sol229-160-ne7-REVIEW-CURRICULUM.md. Two modified files, dist/native-ne7-routes.js and docs/native-editor-ne7.md. Exactly three route explanation strings changed:
- service-frames/1: FRAME_EOF requires a nonfailed decoder with no pending bytes; partial header/body at EOF is FRAME_TRUNCATED, poisoned invalid-length decoder remains FRAME_INVALID.
- service-frames/3: db_response_encode produces p, frame_encode adds length to printed f, response_decode decodes payload p (not reparse of f), validates exact payload length and fields; separate frame-feed control.
- local-db-service/2: receiver may see submitted chunks together or split across reads; submitted lengths are not read sizes, kernel packet counts or timings. Simple caller helpers advance only by positive returns, fail on nonpositive returns and do not retry EINTR. Bounded worker handles recoverable I/O. shutdown(SHUT_WR) closes only sending half, leaves already-open reading half; complete frame and drained buffers lead to clean EOF. Normal explicit ownership cleanup distinct from exceptional exit reclaim.

No native C, project/header, original manifest/checker, fixture, output literal, parser, other route data, shared runtime/editor, registry or canonical archive changes. Parsed route data comparison confirms only these three strings; predecessor and corrected actual native streams/status/metadata and input/project hashes identical across 30 builds and 29 runs, including all seven starter/edit pairs, seven wrong-result controls, compile failure, score101 encode nonzero and seven starter replays. Both actual truncation flags explicitly false. Node full route-data receipt checks PASS.

**Compiler transcription correction:** raw receipts on predecessor and successor report gcc (Debian 14.2.0-19) 14.2.0, not 12.2.0 as mistakenly written in sol229-160-ne7-handoff.md. This successor handoff supersedes that line; original handoff remains byte-identical in its immutable manifest. Genuine Clang unavailable, no substituted compiler.

Reran unchanged original F5 worked examples, full F5 native project including portable codec/actual bounded local streams and independent semantic controls, and seven archive unit controls: all PASS. Reran actual host archive-only marked sixteen-module fixture restore, all 17 ordinary project targets PASS; exact restored per-file hashes and ordinary profile inputs/statuses unchanged from predecessor. Not actual learner work, full course archive or guest evidence.

Independent review of this precise successor pending. Retain predecessor independent scoped PASS and all actual guest/runtime/worker/UI/accessibility/mobile/original11/fresh offline/project/archive/CI/deploy gates and separate GDB blocker; preparation not integration. No guest/UI/remote mutation, remote peer, network performance claim or self-approval attempted.
