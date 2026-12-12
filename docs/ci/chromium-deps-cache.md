# Cache Chromium's Ubuntu packages (#104)

## Problem
Every browser and guest job runs `npx playwright install --with-deps chromium`. That command downloads the Ubuntu packages Chromium needs (fonts, mesa and others, about 36 MB) from the runner's apt mirror. The step usually takes 17–38 s, but the mirror sometimes stalls:
- Run 48816546757: `learner-prefix-prepare` spent 525 s on this step ("Fetched 36.0 MB in 8min 16s (72.6 kB/s)") and `learner-range-part5` spent 515 s. Prefix-prepare gates part6, part11a and part11b, so the whole run finished about 8 minutes later.
- Run 48850104257: one job spent 339 s on the same step.

The browser download itself took about 9 s and was not the problem.

## Change
All 26 install steps in `pages.yml` now use the local action `.github/actions/install-chromium`. It runs the same command, `npx playwright install --with-deps chromium`, with four additions:
1. **Restore:** restores `~/.cache/c-foundry-chromium-debs`, keyed on runner OS, architecture, image (`ImageOS`/`ImageVersion`) and `package-lock.json`.
2. **Seed:** copies the cached `.deb` files into `/var/cache/apt/archives`.
3. **Install:** runs the unchanged command. apt checks each cached package's size and hash against the signed package index and downloads again on any mismatch, so a stale or altered file is never installed.
4. **Save:** on a cache miss, copies the downloaded `.deb` files back for the cache to save.

## Microsoft apt source
The runner image also lists `packages.microsoft.com` as an apt source. It sometimes answers 403, and the install's own `apt-get update` then fails the job ("The repository … is no longer signed"). That happened on #170's first run and on this branch's first run. Chromium needs nothing from that source, so before installing, the action renames any source file that names it to `<file>.disabled`, which apt ignores. Nothing is deleted, and only this disposable runner is affected.

## What is not cached
Only host package downloads are cached, the same kind of input as the existing locked-Linux-inputs cache. The Chromium build, the guest image, compiled objects, the site and test results are not cached. The browser under test is still Playwright's pinned Chromium; the runner's preinstalled Chrome is not used. `quick-feedback.yml` is unchanged.

`test_pages_ci.py` (`test_chromium_install_caches_only_apt_package_inputs`) pins:
- all 26 uses of the action;
- the single install command;
- the single cache path;
- the copy into apt's download cache;
- that the save step runs only on a cache miss;
- that `continue-on-error` and the browser download directory (`ms-playwright`) never appear.

## Confirm
In CI logs, "Seeded N cached package files" should show N > 0 after the first run on an image. The step should then take under about 40 s even when the mirror is slow. If apt is configured not to keep downloaded files, "Kept 0 package files" will show it, and the cache will have no effect without harm.
