#!/usr/bin/env bash
# Dedicated provisional source workflow. No merge, publication, simulator or core mutation.
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
mode="${1:?prepare/build/run}"
if [[ "$mode" == prepare ]];then token="${GH_TOKEN:?}";fi
unset GH_TOKEN
old="$(realpath "${2:?exact prior checkout}")"
root="$(realpath -m "${3:?new scratch root}")"
current="$root/current"
input="$root/inputs"
proof="$root/evidence"
siteproof="$root/site-evidence"
value() { python3 -B - "$here/lock.json" "$1" <<'PY'
import json,sys
v=json.load(open(sys.argv[1]))
for k in sys.argv[2].split('.'):v=v[k]
print(v)
PY
}
base="$(value base.commit)"
source="$(value source.commit)"
repo="$(value repository)"
branch="$(value branch)"
verify="$here/verify-inputs.py"
test "${GITHUB_REPOSITORY:?}" = "$repo"
test "${GITHUB_REF:?}" = "refs/heads/$branch"
test "${GITHUB_EVENT_NAME:?}" = push
test "$root" = "${RUNNER_TEMP:?}/gpu-c-provisional"
test "$old" = "$GITHUB_WORKSPACE/prior-base"
export PYTHONDONTWRITEBYTECODE=1
# No working shell secrets are copied to source or proof.
if [[ "$mode" == prepare ]];then
  mkdir "$root"
  mkdir "$input" "$proof" "$siteproof"
  python3 -B "$verify" launcher "$GITHUB_WORKSPACE/launcher" > "$proof/launcher-seal.json"
  cp -- "$here/lock.json" "$proof/lock.json"
  cp -- "$here/launch.sh" "$proof/launch.sh"
  cp -- "$verify" "$proof/verify-inputs.py"
  cp -- "$here/published-observer.patch" "$proof/published-observer.patch"
  cp -- "$here/offline-boundary.patch" "$proof/offline-boundary.patch"
  printf '%s\n' "$GITHUB_SHA" > "$proof/launcher-commit.txt"
  python3 -B "$verify" checkout base "$old"
  raw() { curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --retry 2 --max-time 120 "$1" --output "$2"; }
  api() {
    curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --retry 2 --max-time 180       --header "Authorization: Bearer ${token:?}" --header 'Accept: application/vnd.github+json'       --header 'X-GitHub-Api-Version: 2022-11-28' "https://api.github.com/repos/$repo/$1" --output "$2"
  }
  api "actions/runs/$(value prior.runId)" "$input/prior-run.json"
  for kind in prepareArtifact continuityArtifact;do
    api "actions/artifacts/$(value prior.$kind.id)" "$input/$kind.json"
  done
  api "actions/artifacts/$(value prior.prepareArtifact.id)/zip" "$input/prepare.zip"
  api "actions/artifacts/$(value prior.continuityArtifact.id)/zip" "$input/continuity.zip"
  unset token
  python3 -B "$verify" metadata "$input"
  raw "https://raw.githubusercontent.com/$repo/$(value source.bundleEvidenceCommit)/$(value source.bundlePath)" "$input/source.bundle"
  raw "https://raw.githubusercontent.com/$repo/$(value template.evidenceCommit)/$(value template.path)" "$input/template.tar.gz"
  python3 -B "$verify" inputs "$input"
  cp "$input/"{prior-run.json,prepareArtifact.json,continuityArtifact.json,prepare.zip,continuity.zip,source.bundle,template.tar.gz} "$proof/"
  cp "$input/prior/"{learner.json,build.json} "$proof/"
  cp "$input/adapted-template/"{qualify.mjs,replay.mjs,published-boot.mjs,offline-boundary.mjs} "$proof/"
  git -C "$old" bundle verify "$input/source.bundle"
  git -C "$old" fetch --no-tags "$input/source.bundle" "$(value source.bundleRef)"
  test "$(git -C "$old" rev-parse FETCH_HEAD)" = "$source"
  git -C "$old" worktree add --detach "$current" "$source"
  python3 -B "$verify" checkout source "$current"
  # Generate only the exact accepted prior verifier's ephemeral adapters.
  for f in local-learner-range.generated.cjs local-learner-range-profile.generated.cjs local-continuity.generated.cjs local-continuity-evidence.generated.cjs local-continuity-profile.generated.cjs;do test ! -e "$old/tests/$f";done
  (
    cd "$old"
    python3 -B .github/scripts/learner/range-generate.py "$old"
    python3 -B .github/scripts/learner/continuity-generate.py "$old"
    export LEARNER_IDENTITY_JSON="$(cat "$input/prior/learner.json")"
    node - "$input/prior/continuity" <<'JS'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const x=JSON.parse(process.env.LEARNER_IDENTITY_JSON);
require('./.github/scripts/learner/continuity-runtime.cjs').verifyContinuity(path.resolve(process.argv[2]),{commit:x.commit,site:x.site,run:x.nonce},new Set()).then(({receipt:r,records})=>{
 assert.equal(r.rawFrameNonces,59);assert.equal(r.downloads.length,16);assert.equal(records.length,17);
 console.log(JSON.stringify({status:'PASS actual prior raw continuity',archive:r.archive.archive,rawFrameNonces:r.rawFrameNonces,downloads:r.downloads.length,records:records.length}));
}).catch(e=>{console.error(e);process.exitCode=1;});
JS
  ) | tee "$proof/prior-raw.log"
  printf '%s\n' 'PASS exact provisional source and real compatible prior; no current guest yet' > "$proof/prepare-status.txt"
elif [[ "$mode" == build ]];then
  test -f "$proof/prepare-status.txt"
  python3 -B "$verify" checkout source "$current"
  cd "$current"
  npm ci
  npx playwright install --with-deps chromium
  # Official exact source build + full immutable site transfer; not route fixture.
  export GITHUB_SHA="$source"
  GITHUB_OUTPUT="$siteproof/build-outputs.txt" python3 -B .github/scripts/part_ci.py build --archive "$siteproof/site.tar" --receipt "$siteproof/build.json" | tee "$proof/build.log"
  python3 -B "$verify" pin "$input" "$current" "$old" "$proof/qualification" > "$proof/FINAL-PIN.json"
  cp ".build/site/release.json" "$proof/release.json"
  cp "$siteproof/build.json" "$proof/site-build.json"
  cp "$siteproof/build-outputs.txt" "$proof/build-outputs.txt"
  python3 -B "$verify" site "$current" "$siteproof" "$proof/FINAL-PIN.json" > "$proof/site-before.json"
  sha256sum "$siteproof/site.tar" "$proof/FINAL-PIN.json" "$proof/release.json" > "$proof/site-sha256.txt"
  node "$input/adapted-template/qualify.mjs" --preflight "$proof/FINAL-PIN.json" | tee "$proof/preflight.log"
elif [[ "$mode" == run ]];then
  test -f "$proof/preflight.log"
  python3 -B "$verify" checkout source "$current"
  cd "$current"
  export GITHUB_SHA="$source"
  python3 -B "$verify" site "$current" "$siteproof" "$proof/FINAL-PIN.json" > "$proof/site-prerun.json"
  cmp "$proof/site-before.json" "$proof/site-prerun.json"
  # Exact reviewed real public UI and raw oracle. No fake success on runner failure.
  node "$input/adapted-template/qualify.mjs" "$proof/FINAL-PIN.json" 2>&1 | tee "$proof/qualify.log"
  node "$input/adapted-template/replay.mjs" "$proof/FINAL-PIN.json" 2>&1 | tee "$proof/replay.log"
  python3 -B "$verify" site "$current" "$siteproof" "$proof/FINAL-PIN.json" > "$proof/site-after.json"
  cmp "$proof/site-before.json" "$proof/site-after.json"
  printf '%s\n' 'PASS provisional actual Browser Linux CUDA-only GPU-C CPU/source qualification and strict replay; not current CUDA simulation, final accepted-base, merge or deployment evidence' > "$proof/provisional-pass.txt"
else
  printf 'Unknown launcher phase\n' >&2; exit 2
fi
