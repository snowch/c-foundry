# NE3 correction handoff (pre-integration only)

Exact successor: `da5fa3c3e00d991e2c36d45d4d6ac20da4256036`, tree `ac68391ff838308b661d2ddc128d06db7fef43ca`, sole parent `25efae476693625092d96cb37cee78ab4e0e28f1`. Isolated sparse repo: `/dev/shm/native-ne3-prep`.

The independent curriculum review's two required pre-integration corrections are addressed: (1) summary extraction fails closed on stdout **or stderr** truncation so incomplete diagnostics are not silently summarized as complete; a separate explicit receipt-shaped negative confirms valid stdout with stderrTruncated=true returns null, as well as the parameterized control on every test receipt. (2) Ship/5's explanation states precisely that once the temporary stream opens, the roundtrip attempts close exactly once even on a later save/seek/load failure; success requires copied row equality and successful close. Only route data, its test, and documentation changed; existing accepted native examples, original manifest/oracles/worker/runtime remain untouched.

Re-ran full actual host qualification at this successor: GCC 14.2.0, ten starter/current pairs + 13 controls (true compile/run exit/streams, original source immutability) PASS, original 88-byte persistence export and independent release checker PASS, existing eight two-reader compatibility fixtures PASS. Clang remains absent; no qualification. Route-data gate PASS with both truncation checks. Raw actual host receipts compressed in `corrected-host-receipts.json.gz`; digest in `CORRECTION-MANIFEST.json`. The previous independent review still applies to unchanged native sources and oracles. A reviewer must independently verify the narrow changes before integration.

Bundles imported successfully in a separate bare repository with base-object alternate. `ne3.bundle` is the original preparation increment from b699ed4; `ne3-correction.bundle` is an additional 1.3 KiB increment from 25efae4. Both verified and fetched; exact successor, sole parent and tree confirmed, diff check clean. In any local repository containing exact original base, restore in order:
```sh
git bundle verify /workspace/scratch/native-ne3/ne3.bundle
git fetch /workspace/scratch/native-ne3/ne3.bundle HEAD:refs/heads/ne3-initial
git bundle verify /workspace/scratch/native-ne3/ne3-correction.bundle
git fetch /workspace/scratch/native-ne3/ne3-correction.bundle refs/heads/prepare-ne3-corrected:refs/heads/prepare-ne3-corrected
git rev-parse refs/heads/prepare-ne3-corrected refs/heads/prepare-ne3-corrected^ refs/heads/prepare-ne3-corrected^{tree}
```
Review independent hashes in manifest. Use corrected successor for eventual centrally reconciled registry/worker integration; do not integrate stale 25efae4 alone.

**HOLD remains** pending original eleven-route live guest worker reliability gates and actual primary editor integration/guest/offline/mobile acceptance. No shared runtime or original sources altered, no remote action, no self-approval.
