# Epoch216 — exact actual F5 main backport of owner Course contents default

Issue #13 owner comment 7464495074 asks fresh Course contents show Part 1 Chapter 1 immediately, not blank right pane. Parent separately requested a small independent actual-main correction so live UX can be addressed without waiting for unrelated downstream qualifications.

**Local only.** No push, branch creation on remote, PR, publication, promotion, merge, or approval performed by implementer. Use ordinary supported formal PR path only after the parent independently reviews, revalidates actual main/lease, and determines the authorized next step. Do not merge before actual F5 production acceptance and complete exact required CI/review gate.

## Exact tree and payload

- Actual F5 base snapshot: cda543055b36840c1630209bb026e9f912623132, tree 4f363c7f7638aa261f6a720cbe11b42e52d1a96e.
- Candidate: 2120cb99266cb89647c14f610cdebe87c26d5cf8, tree 2b5256bb2efa02e93d0340c79a95f7a17378f05c, sole parent exact F5 base. Local ref refs/heads/epoch216-contents-default-actual-main in the existing object repo.
- Five regular 100644 paths, 99,761 bytes of exact raw candidate file contents. `changed-files.json` includes SHA1 Git blob and SHA256 hashes, mode, base blob/existence, exact persistent raw bytes in payload/, and the tree. These are directly extracted from Git, then independently checked via hash-object and exact worktree equality.
- Incremental bundle `contents-default-actual-main.bundle`, SHA256 f4c15ca8783cfe2091d332f5208983fc8767fe8df025248e4e03b038d5545707, requires base cda543055. Patch SHA256 d1a8aad0c0e38ed5f9f014fbd98448f7edb4f081aacd9ff62384810e5f1cde05.
- Separate unchanged downstream implementation remains 02ec1b5032... on provisional base97e52d92... at /workspace/scratch/epoch216-course-contents-default. This actual-main patch is NOT that provisional chain nor a policy workaround; the owner requested a new narrowly scoped live correction, without importing P2, P0, #160, GPU, concept-index, or other downstream changes.

## Scope

Both fresh direct `#/course/contents` and Browse parts go to canonical `#/course/contents/1/first-program` and expand Chapter 1 without choosing a reading. Bare-route canonicalization replaces the current history entry; known q search remains, user explicit part/chapter URLs stay exact. Explicit all-parts collapse becomes `#/course/contents?view=parts` and remains shareable with q on reload/Back/Forward. Narrow All parts retains summary focus and clears closed chapters from the dedicated view. Deliberate contextual drawer collapse retains explicit all-parts full-link; normal drawer browsing and contextual lesson link independent. Resume remains the current reading/next unfinished target and no lesson selection, mark, draft or runtime operation is initiated.

Actual F5 retains its current **title-only search input** rather than importing the later concept-index; query-clear tests use its existing input. Fixed Part9 count stays **15** (actual F5 source confirmed, unlike 23 in separate downstream candidate). No curriculum source, CSS, generated archive, dependencies, historical audit ledgers, CI workflow, or runtime code modified. New focused test inserted once in pre-existing authoritative browser script; old current test expectations changed only for owner-superseded fresh-empty state and new explicit collapsed URL semantics.

## Exact source-only browser fixture

Checkout /dev/shm/epoch216-contents-default-main, shell /dev/shm/epoch216-contents-default-main/.build/site. Exact committed dist + existing buildOffline; release 9142061afbcbee43fdf1e3d71c30585239d26193149e4a890bed21142639404f (221 files, 27,809,168 bytes), manifest exact candidate commit, site fingerprint a946d166f370cc0c6123b06d96ed6896e3fe016e79406c2661ee4a63d4ab79d5 verified by existing pages_ci.py. **Not the full Linux guest build, deployable Pages artifact, or comprehensive gate.** Keep fixture for independent review. Screenshots show 390/768/820/1440 light/dark; actual F5 UI still uses existing title-only search component. New owner browser assertions independent of curriculum-generated IDs for first chapter and reading targets, and test actual fresh/offline contexts with no prior lesson, persisted unrelated unfinished and marked reading/draft/resume.

## Completed local verification

- PASS exact owner default browser: direct and Browse in 8 fresh actual browser contexts (390/768/820/1440 × light/dark), keyboard/touch, split/narrow, chapter visible, no overflow or compiler/guest worker, explicit collapse and route/historical restoration, real unrelated initial and marked reading Resume/draft, actual contextual lesson drawer link, fresh cached shell offline both no saved reading and saved reading. Light-820 screenshot visually inspected on actual F5 course (312 lessons, existing title-only search).
- PASS exact complete course-hubs browser: 11 parts and aliases, 6 widths × 2 themes, compact card geometry, accessible names, links, cross-tab marks, progress, draft and offline shell. Previous Part9=15 expected retained.
- PASS exact shared-navigation navigation body: explicit `?view=parts` round-trips, both bare and collapsed q restoration with title-search clear, invalid recovery, focus, responsive drawer and cross-tab marks/draft. Its appended header-status real-guest scenario then failed because the source-only fixture omits real guest payload; log preserves “Missing real guest download request” and nonzero exit. Full combined browser command **not qualified**; no skip or weakening committed, no guest claim.
- PASS historical audit ledgers both unmodified: shared navigation 27,474 current fields / 30,255 exact delta rows; course hubs 3,327 current fields and dynamic states. No course/audit source path changed.
- PASS exact existing CI command plan maps new owner test once; full existing CI unit 15 tests passed after adding pristine native source to sparse local workspace. The initial sparse-file ENOENT is retained separately; it was an incomplete checkout, not a candidate change or waiver. No gate/timeout/guest shard changes.
- PASS exact bundle verification against available base; diff check and source worktree clean. PASS raw five changed files reconstruct target tree in a separate pristine-base temporary Git index.

Independent reviewer should verify this exact source tree and actual-main ancestry/lease before any ordinary authorized connector publication. A formal PR/CI must run the actual full-build guest/header/comprehensive checks; the local shell qualification is intentionally scoped. No self-approval.

