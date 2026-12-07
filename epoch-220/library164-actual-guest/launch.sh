#!/usr/bin/env bash
# Optional isolated actual guest qualification, never ordinary CI or deploy.
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
mode="${1:?prepare/build/run/replay/postflight/gate}"
product="$(realpath -m "${2:?exact ordinary source checkout}")"
root="$(realpath -m "${3:?isolated scratch root}")"
proof="$root/evidence"
siteproof="$root/site-evidence"
package="$root/launcher-package"
site="$product/.build/site"
verify="$here/verify-inputs.py"
value() { python3 -B - "$here/lock.json" "$1" <<'PY'
import json,sys
v=json.load(open(sys.argv[1]))
for k in sys.argv[2].split('.'):v=v[k]
print(v)
PY
}
source="$(value source.commit)"
tree="$(value source.tree)"
base="$(value launcherParent)"
core="$(value source.coreSha256)"
core_bytes="$(value source.coreBytes)"
manifest="$(value launcherPackage.manifestSha256)"
repo="$(value repository)"
branch="$(value branch)"
test "${GITHUB_REPOSITORY:?}" = "$repo"
test "${GITHUB_REF:?}" = "refs/heads/$branch"
test "${GITHUB_EVENT_NAME:?}" = push
test "$root" = "${RUNNER_TEMP:?}/library164-actual-guest"
test "$product" = "${GITHUB_WORKSPACE:?}/product"
test "$here" = "$GITHUB_WORKSPACE/launcher/epoch-220/library164-actual-guest"
test -d "$proof" && test -d "$siteproof"
unset GH_TOKEN GITHUB_TOKEN NODE_OPTIONS NODE_PATH
export PYTHONDONTWRITEBYTECODE=1
export GIT_NO_REPLACE_OBJECTS=1 GIT_NO_LAZY_FETCH=1 GIT_TERMINAL_PROMPT=0
export FOUNDRY_ROOT="$product" SITE_ROOT="$site"
export LIBRARY_GUEST_PIN="$proof/library-guest-pin.json"
export LIBRARY_GUEST_EVIDENCE="$proof/library-guest"
export LIBRARY_GUEST_LAUNCHER_MANIFEST_SHA256="$manifest"
finalize() {
  python3 -B "$package/tests/finalize-building-libraries-guest.py" \
    --root "$product" --site "$site" --accepted-base "$base" --candidate "$source" \
    --tree "$tree" --core-sha256 "$core" --core-bytes "$core_bytes" \
    --launcher-root "$package" --launcher-manifest "$package/manifest.json" \
    --launcher-manifest-sha256 "$manifest" \
    --authored-pins "$package/tests/building-libraries-authored-pins.json" --output "$1"
}
check_source() { python3 -B "$verify" source "$product"; }
check_package() { python3 -B "$verify" extracted "$package"; }
check_site() {
  local fp
  fp="$(cd "$product" && python3 -B .github/scripts/pages_ci.py fingerprint)"
  [[ "$fp" =~ ^site=[0-9a-f]{64}$ ]]
  python3 -B "$verify" site "$product" "$siteproof" "${fp#site=}" "${GITHUB_RUN_ID:?}" "${GITHUB_RUN_ATTEMPT:?}"
}
check_prerun() {
  check_package > "$proof/package-prerun.json"
  cmp "$proof/package-before.json" "$proof/package-prerun.json"
  check_source > "$proof/source-prerun.json"
  cmp "$proof/source-before.json" "$proof/source-prerun.json"
  check_site > "$proof/site-prerun.json"
  cmp "$proof/site-before.json" "$proof/site-prerun.json"
}
capture_site_metadata() {
  # Actual generated current raw metadata only; no previous production replacement.
  mkdir -p "$proof/current-site"
  for name in release.json sw.js linux/runtime/image.json linux/runtime/parts.json \
        assets/c-foundry-browser-manifest.json assets/browser-linux-sources.json assets/native-example-cases.json \
        assets/optional-tinydb-gpu-source-manifest.json; do
    if [[ -f "$site/$name" && ! -L "$site/$name" ]];then
      mkdir -p "$proof/current-site/$(dirname "$name")"
      cp -- "$site/$name" "$proof/current-site/$name"
    fi
  done
}
if [[ "$mode" == prepare ]];then
  test ! -e "$package"
  python3 -B "$verify" launcher "$GITHUB_WORKSPACE/launcher" "${GITHUB_SHA:?}" > "$proof/launcher-checkout.json"
  cp -- "$here/lock.json" "$here/launch.sh" "$verify" "$here/README.md" "$here/launcher.tar.gz" "$proof/"
  cp -- "$GITHUB_WORKSPACE/launcher/.github/workflows/library164-actual-guest.yml" "$proof/workflow.yml"
  check_source > "$proof/source-before.json"
  python3 -B "$verify" unpack "$here/launcher.tar.gz" "$package" > "$proof/package-before.json"
  cp -- "$package/manifest.json" "$package/current-source-config.json" "$package/current-source-only-release.json" "$proof/"
  cp -a -- "$package/previous-production" "$proof/previous-production"
  printf '%s\n' 'PASS exact separate current source and immutable reviewed launcher; prior production retained separately; no current full runtime yet' > "$proof/prepare-status.txt"
elif [[ "$mode" == build ]];then
  test -f "$proof/prepare-status.txt"
  check_source > "$proof/source-build.json"
  cmp "$proof/source-before.json" "$proof/source-build.json"
  check_package > "$proof/package-build.json"
  cmp "$proof/package-before.json" "$proof/package-build.json"
  cd "$product"
  node --version | tee "$proof/node-version.txt"
  npm ci 2>&1 | tee "$proof/npm-ci.log"
  python3 -B .github/scripts/pages_ci.py seed-cache 2>&1 | tee "$proof/locked-inputs.log"
  npx playwright install --with-deps chromium 2>&1 | tee "$proof/playwright-install.log"
  # Exact ordinary producer command, with actual guest build and locked input hash checks.
  # Only this subprocess receives the independently pinned ordinary source SHA;
  # the workflow's launcher run identity is preserved in launcher-run.txt.
  env GITHUB_SHA="$source" GITHUB_OUTPUT="$siteproof/build-outputs.txt" \
      python3 -B .github/scripts/part_ci.py build --archive "$siteproof/site.tar" --receipt "$siteproof/build.json" \
      2>&1 | tee "$proof/build.log"
  cp -- "$siteproof/build.json" "$siteproof/build-outputs.txt" "$proof/"
  capture_site_metadata
  check_site > "$proof/site-before.json"
  finalize "$LIBRARY_GUEST_PIN" 2>&1 | tee "$proof/finalize.log"
  test -s "$LIBRARY_GUEST_PIN"
  printf '%s\n' 'PASS exact actual full current site finalized; no current guest qualification yet' > "$proof/build-status.txt"
elif [[ "$mode" == run ]];then
  test -f "$proof/build-status.txt"
  check_prerun
  mkdir -p "$LIBRARY_GUEST_EVIDENCE"
  cd "$product"
  node "$package/tests/building-libraries-guest.cjs" 2>&1 | tee "$proof/guest.log"
elif [[ "$mode" == replay ]];then
  test -s "$LIBRARY_GUEST_EVIDENCE/actual-library-guest.json"
  check_package > "$proof/package-replay.json"
  cmp "$proof/package-before.json" "$proof/package-replay.json"
  cd "$product"
  node "$package/tests/verify-building-libraries-guest-receipt.cjs" 2>&1 | tee "$proof/replay.log"
elif [[ "$mode" == postflight ]];then
  # Always run if build progressed; no synthetic after-pin or PASS on guest failure.
  if [[ ! -f "$proof/prepare-status.txt" ]];then
    printf '%s\n' 'HOLD preparation incomplete; no actual current guest claim' > "$proof/postflight-status.txt"
    exit 0
  fi
  check_source > "$proof/source-postflight.json"
  cmp "$proof/source-before.json" "$proof/source-postflight.json"
  check_package > "$proof/package-postflight.json"
  cmp "$proof/package-before.json" "$proof/package-postflight.json"
  capture_site_metadata
  if [[ ! -f "$proof/site-before.json" ]];then
    printf '%s\n' 'HOLD no exact sealed full current site completed' > "$proof/postflight-status.txt"
    exit 0
  fi
  check_site > "$proof/site-postflight.json"
  cmp "$proof/site-before.json" "$proof/site-postflight.json"
  if [[ ! -f "$LIBRARY_GUEST_PIN" ]];then
    printf '%s\n' 'HOLD no actual full current pin created' > "$proof/postflight-status.txt"
    exit 0
  fi
  finalize "$proof/pin-postflight.json" 2>&1 | tee "$proof/postflight-finalize.log"
  cmp "$LIBRARY_GUEST_PIN" "$proof/pin-postflight.json"
  printf '%s\n' 'PASS exact postflight source/site/pin integrity (not independent guest pass)' > "$proof/postflight-status.txt"
elif [[ "$mode" == gate ]];then
  python3 -B "$verify" gate "$proof" | tee "$proof/actual-full-guest-gate.json"
  printf '%s\n' 'PASS actual exact current full library Browser Linux qualification and independent strict raw replay; not ordinary CI, merge or deploy' > "$proof/actual-full-guest-pass.txt"
else
  printf 'Unknown launcher phase\n' >&2;exit 2
fi
