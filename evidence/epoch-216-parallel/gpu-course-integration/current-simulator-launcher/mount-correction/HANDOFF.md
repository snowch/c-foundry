# Current TinyDB simulator mount containment correction — independent review

**Local isolated candidate only. No actual corrected mounted host, Docker
build, simulator launch, remote mutation or qualification.** Actual previous
run 47705366793 was terminal FAIL_NOT_QUALIFIED before any Docker build;
preserve its raw artifact/job log/review. Current functional qualification
remains HOLD. No normal CI, required gate, product branch/PR, guest, Pages,
deployment, physical GPU, WebGPU/WGSL or timing claim.

## Exact successor and scope

- Exact local candidate 3e63b71798cf5e1eb051dc1f5051bb5d283ef95d,
  tree d0a05c4c730911087df044437d20110420615f85.
- Sole actual remote failed experiment parent
  953b790ff9763f13280231165cb685df69a8c232,
  tree 15cb83b0e1adff4fde659a7874de40f0b95e7bb5,
  sole actual F5 ancestor cda543055b36840c1630209bb026e9f912623132.
  Actual public read-only Git commit API metadata retrieved; raw commit object
  reconstructed and SHA1 verified byte-for-byte exactly to actual parent.
  No remote changes, auth fallback, rewriting, or local candidate-parent
  substitution. Raw exact object/API receipt in local-check.
- Three prior launcher paths modified; lock.json unchanged. Cumulative
  exact four additions relative to F5. Original source target5399cc55,
  24 ordered successors and immutable evidence/source lock unchanged.
  Current source lock SHA256 f27699126f627423b896eff276fc2accd52d1c91e48a39cb6224712bef1931c9.
- Exact bundle mount-propagation-correction.bundle is 8,472B,
  SHA256 d008d004b343d05114365813799220329018a9b5282bae70611cb9391c6deef9,
  prerequisite actual failed remote953b…, exact existing isolated ref.
  Separately imported into new local repository where successor object absent
  before import, verified exact parent/tree. No configured remote.
  All four exact bytes/modes/blob SHA1/SHA256 plus controlled evidence file
  hashes listed in manifest.json. Object repo
  /dev/shm/gpu-current-simulator-mount-correction/commit-repo.
- Workflow unchanged branch/repo scope and read-only contents permission,
  same pinned actions; checkout depth2 only to verify exact actual failed
  parent object (still no persisted credentials). Guard rejects any different
  parent or added/changed unrelated path; exactly three prior launcher paths
  differ and cumulative product-independent only four additions.

## Actual failure and correction rationale

Prior actual terminal run restored all six bundles and 24 successors; source
preparation, native tests, source-only release and 13 expected input receipts,
capacity, actual backing/view RO and evidence RW all passed. The combined
assertion after writing sentinel failed. Raw artifact16011510008 contained
the intended evidence sentinel, proving that one observation; the backing
placeholder visibility and other exact observations were not recorded
separately. Shared bind-mount propagation is a plausible hypothesis, **not
proven measurement**. Existing readonly gate must not be weakened.

Only invocation-owned *fresh exact bind mounts* are now made private using
nonrecursive --make-private before creating further child mounts. No
system/root/host propagation changes, recursive private command, alternate
permission workaround, chmod of source, or unrelated mounts. Record scoped
raw /proc/self/mountinfo before bind, after bind, after private; exact unique
owned mount IDs, absent optional propagation fields (shared/master/
propagate_from/unbindable/unknown fail closed), independent findmnt and
statvfs readonly/writable permission. Require evidence child parent ID equal
locked view's mount ID; no actual separate/nested backing/other unexpected
view/evidence source mounts; direct backing placeholder nearest mount must
resolve to backing and be effectively readonly.

Before and after exclusive sentinel creation, independent actual directory
listings, device/inode identity, actual RO flags, evidence sentinel exact
payload + length/SHA and same inode. Source backing and view same root inode;
evidence source and mounted view same distinct writable directory and proof;
underlying backing placeholder remains empty, sentinel invisible, and new
file open explicitly refuses with EROFS under ordinary user (no bytes are
written). Generic EACCES/EPERM is not accepted. If unexpected successful
empty file creation occurs, retain it as failed evidence and fail inventory
condition. Every individual mapping subcondition has explicit receipt even
on failure. Both backing and view full source inventories equal exact
prepared original before and after attempt; mount IDs/layout/mapping/write
refusal rechecked after gate. Only reverse-order cleanup of exact unchanged
owned mount IDs; refuse cleanup of changed/unowned paths or parent with
mounted descendants, verify scoped mountpoints gone and source/placeholder
and view intact/empty after cleanup. Preserve original failure with separate
postcondition failure note. No new mutable source behavior or gate bypass.

## Local exact and controlled verification

- Actual existing prepared source inventory and all 13 exact current
  expected input receipts re-verified against prior exact accepted local and
  actual hosted source preparation. Source lock byte-identical. AST comparison
  confirms every prior existing simulator semantic/build/prepare/oracle/
  artifact function unchanged except hosted_import, inspect_mount and
  readonly_view; added narrowly scoped mount/mapping helper functions.
- Actual local /proc/self/mountinfo read-only parser success; controlled
  shared/master/propagate_from, unbindable, unknown, invalid escape and
  duplicate identity negatives.
- Actual local directory/sentinel reads and controlled hypothetical RO
  flags/aliases tested mapping predicate positive; 10 independent mutations
  refused with explicit diagnostic receipts (propagated alias/sentinel
  visibility, writable backing, different directory/proof inode, wrong
  payload, extra listing, different backing/view, missing observation,
  unexpected backing note).
- Actual writable fixture refusal before write-open, controlled exact EROFS
  vs generic EACCES/EPERM and unexpected successful newly-created empty
  fixture probes. No actual privileged mount operation.
- Controlled mocked bind/private/remount command ordering; still-shared
  and preexisting exact mountpoint refused. Controlled mock exact mount
  parent-child and propagated/hidden nested submount refusals. Controlled
  changed output ID cleanup refused, containing parent cleanup refused, and
  original first failure preserved with separate cleanup failures. All mocked
  commands were purely test doubles, never invoked actual privileged mount.
- Controlled test program/log and diagnostic receipt fixtures in local-check.
  No controlled fixture is claimed as actual hosted evidence.

Independent technical review and owner-authorized expected-head existing
isolated branch update (actual failed953b, main still exact F5 cda) required
before a new hosted execution. Current real corrected private mounts,
container build and full actual thirteen current functional cases remain
unrun. Any capacity, containment, provenance, cleanup or actual simulator
failure is not qualification; preserve terminal raw evidence and stop.
