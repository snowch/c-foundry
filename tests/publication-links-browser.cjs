const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {get} = require('node:http');
const {gzipSync, gunzipSync} = require('node:zlib');
const {chromium} = require('playwright');
const {start} = require('./server.cjs');

const site = path.resolve('.build/site');
const bundle = 'assets/c-foundry-browser.tar.gz';
const bundleManifest = 'assets/c-foundry-browser-manifest.json';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function pinned(href, base, id, asset) {
  assert.equal(href, new URL(`releases/${id}/${asset}`, base).href,
    `Expected exactly one current immutable release prefix for ${asset}`);
}

// A new, uncached network connection outside every Chromium context and its
// service worker. A timeout or arbitrary HTTP status does not prove refusal.
function originStatus(href) {
  return new Promise((resolve, reject) => {
    const request = get(href, {agent: false, headers: {'Cache-Control': 'no-store'}}, response => {
      response.once('error', reject);
      response.once('end', () => resolve(response.statusCode));
      response.resume();
    });
    request.once('error', reject);
    request.setTimeout(10000, () => request.destroy(new Error('Origin probe timed out')));
  });
}

// A distinct, internally consistent, valid source bundle, independent of Git
// history (the required browser gate uses a shallow checkout). Change one
// harmless README content byte, preserving the tar structure and file length,
// and update both the archive identity and that file's entry in its manifest.
async function differentBundle(archive, manifest) {
  const readme = await fs.readFile('README.md');
  const contents = gunzipSync(archive);
  const offset = contents.indexOf(readme);
  assert.ok(offset >= 0, 'Fixture archive contains the current README');
  assert.equal(contents.indexOf(readme, offset + 1), -1, 'README is unique within the tar');
  const changed = Buffer.from(readme);
  const letter = changed.findIndex(byte => (byte >= 65 && byte <= 90) || (byte >= 97 && byte <= 122));
  assert.ok(letter >= 0);
  changed[letter] ^= 32;
  changed.copy(contents, offset);
  const otherArchive = gzipSync(contents, {level: 9});
  const identity = JSON.parse(manifest);
  const file = identity.files.find(entry => entry.path === 'README.md');
  assert.equal(file.bytes, readme.length);
  assert.equal(file.sha256, hash(readme));
  file.sha256 = hash(changed);
  identity.bytes = otherArchive.length;
  identity.sha256 = hash(otherArchive);
  assert.notEqual(identity.sha256, hash(archive));
  assert.deepEqual(gunzipSync(otherArchive), contents);
  return {archive: otherArchive, manifest: Buffer.from(JSON.stringify(identity, null, 2) + '\n')};
}

async function main() {
  const releaseBytes = await fs.readFile(path.join(site, 'release.json'));
  const release = JSON.parse(releaseBytes);
  const expectedManifest = await fs.readFile(path.join('dist', bundleManifest));
  const expectedArchive = await fs.readFile(path.join('dist', bundle));
  const bundleIdentity = JSON.parse(expectedManifest);
  assert.equal(expectedArchive.length, bundleIdentity.bytes);
  assert.equal(hash(expectedArchive), bundleIdentity.sha256);
  const entry = asset => {
    const value = release.files.find(file => file.path === asset);
    assert.ok(value, `Missing release manifest entry: ${asset}`);
    return value;
  };
  const {server, url} = await start({root: site});
  let browser, originStop;
  // Idempotent: also used by finally if the test fails before saving a copy.
  function stopOrigin() {
    return originStop ||= new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
      server.closeAllConnections();
    });
  }
  try {
    browser = await chromium.launch({
      headless: true,
      ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {}),
    });
    const assetUrl = asset => new URL(`releases/${release.id}/${asset}`, url).href;
    const duplicate = assetUrl(`releases/${release.id}/${bundle}`);
    assert.throws(() => pinned(duplicate, url, release.id, bundle), /exactly one current immutable/);

    // Actual GETs in an uncontrolled browser must work even without a service worker.
    const online = await browser.newContext({serviceWorkers: 'block', viewport: {width: 390, height: 844}});
    const rootMetadata = await online.request.get(url + 'release.json');
    const pinnedMetadata = await online.request.get(assetUrl('release.json'));
    assert.equal(rootMetadata.status(), 200);
    assert.equal(pinnedMetadata.status(), 200);
    assert.deepEqual(await rootMetadata.body(), releaseBytes);
    assert.deepEqual(await pinnedMetadata.body(), releaseBytes);
    assert.equal((await online.request.get(duplicate)).status(), 404, 'Duplicated prefix must not reach a real release file');

    async function checkLink(page, locator, asset, text, offline = false) {
      const href = await locator.evaluate(el => el.href);
      pinned(href, url, release.id, asset);
      const expected = entry(asset);
      // Fetch the actual displayed destination from the page, not a reconstructed
      // path; offline requests exercise the controlling service worker.
      const result = await page.evaluate(async ({href, readText}) => {
        const response = await fetch(href, {cache: 'no-store'});
        const bytes = await response.arrayBuffer();
        const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
          byte => byte.toString(16).padStart(2, '0')).join('');
        return {status: response.status, bytes: bytes.byteLength, sha256,
          text: readText ? new TextDecoder().decode(bytes) : null};
      }, {href, readText: !!text});
      assert.equal(result.status, 200, `${offline ? 'Offline' : 'Online'} GET ${asset}`);
      assert.equal(result.bytes, expected.bytes, asset);
      assert.equal(result.sha256, expected.sha256, asset);
      if (text) assert.match(result.text, text);
      return result;
    }
    async function checkLinux(page, offline = false) {
      await page.locator('#linux-view').waitFor();
      assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'), release.id);
      const download = page.locator('#linux-bundle');
      assert.equal(await download.getAttribute('download'), 'c-foundry-browser.tar.gz');
      assert.equal(await download.getAttribute('aria-describedby'), 'linux-bundle-note linux-bundle-status');
      assert.match(await page.locator('#linux-bundle-note').textContent(),
        /Original course files only, not your drafts or Linux work backup\. No guest startup needed\. Save this version offline in App status/);
      assert.equal(await page.locator('#linux-bundle-status').getAttribute('role'), 'status');
      // Build-authored receipts must agree with the actual release manifest,
      // not solely with a source manifest served by the same cache.
      for (const [asset, prefix] of [[bundle, 'data-bundle'], [bundleManifest, 'data-bundle-manifest']]) {
        assert.equal(await download.getAttribute(prefix + '-bytes'), String(entry(asset).bytes));
        assert.equal(await download.getAttribute(prefix + '-sha256'), entry(asset).sha256);
      }
      const archive = await checkLink(page, download, bundle, null, offline);
      assert.equal(archive.bytes, bundleIdentity.bytes);
      assert.equal(archive.sha256, bundleIdentity.sha256);
      await checkLink(page, page.getByRole('link', {name: 'Runtime sources and licences'}), 'linux/notices/SOURCES.md',
        /# Sources and licences[\s\S]*v86[\s\S]*BSD-2-Clause[\s\S]*SeaBIOS/, offline);
      // The actual course archive and its independent manifest are both release-pinned.
      const actual = await page.evaluate(async href => {
        const response = await fetch(href, {cache: 'no-store'});
        return {status: response.status, text: await response.text()};
      }, assetUrl(bundleManifest));
      assert.equal(actual.status, 200);
      assert.equal(hash(Buffer.from(actual.text)), entry(bundleManifest).sha256);
      assert.deepEqual(Buffer.from(actual.text), expectedManifest);
    }
    async function checkManual(page, offline = false) {
      // The reader creates these links at runtime; the build-time HTML rewriter
      // cannot have pinned them. They must still use exactly the same release.
      await page.goto(url + '#/manual/printf.3');
      const reader = page.locator('.manual-reader');
      await reader.waitFor();
      await checkLink(page, reader.getByRole('link', {name: 'Original source and copyright notice'}),
        'manuals/source/printf.3', /Copyright,[\s\S]*SPDX-License-Identifier/, offline);
      await checkLink(page, reader.getByRole('link', {name: 'Licences and provenance'}),
        'manuals/NOTICE.md', /# Bundled Linux manual pages[\s\S]*Linux man-pages 6.16/, offline);
      assert.ok(await reader.locator('a[href^="#/manual/"]').count(), 'Hash-relative manual navigation is preserved');
    }
    async function downloadExact(page, activate) {
      const link = page.locator('#linux-bundle'), before = page.url();
      const [download] = await Promise.all([page.waitForEvent('download'), activate(link)]);
      assert.equal(download.suggestedFilename(), 'c-foundry-browser.tar.gz');
      assert.equal(await download.failure(), null, 'Browser must finish the actual file download, not just emit an event');
      assert.deepEqual(await fs.readFile(await download.path()), expectedArchive);
      assert.equal(page.url(), before, 'Downloading must not navigate away from the lab');
      pinned(await link.evaluate(el => el.href), url, release.id, bundle);
    }
    async function checkRequested(page) {
      assert.match(await page.locator('#linux-bundle-status').textContent(), /Download requested.*Check your browser/);
      assert.equal(await page.locator('#linux-bundle').getAttribute('aria-disabled'), null);
    }
    // Direct hash load, and a separate home-to-Linux route transition.
    const direct = await online.newPage();
    await direct.goto(url + '#/linux');
    await checkLinux(direct);
    await downloadExact(direct, link => link.click());
    const route = await online.newPage();
    await route.goto(url + '#/course');
    await route.locator('#linux-nav').click();
    await checkLinux(route);
    await checkManual(route);
    await route.locator('#linux-nav').click();
    await checkLinux(route);
    await online.close();

    // Use the actual Save offline copy action and a fresh offline page, not an
    // artificial cache seeded by the test. Locally stored drafts remain intact.
    const saved = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true});
    const page = await saved.newPage();
    await page.goto(url + '#/chapter/first-program/1');
    await page.locator('#editor').fill('#include <stdio.h>\nint main(void){puts("keep draft");return 0;}\n');
    await page.locator('#app-status-open').click();
    await page.locator('#download-update').click();
    await page.waitForFunction(() => document.querySelector('#version-status').textContent.includes('Downloaded and ready'),
      null, {timeout: 120000});
    await page.locator('#app-status-close').click();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    // A controlled online document also downloads exactly the current bytes.
    await page.goto(url + '#/linux');
    await checkLinux(page);
    await downloadExact(page, link => link.press('Enter'));
    await checkRequested(page);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'linux-bundle');
    // navigator.onLine is a browser connectivity hint, not proof of actual
    // origin reachability (in particular for a new page in an offline context).
    // First prove the actual pinned archive can be reached independently;
    // then stop the origin and all existing connections before the fresh page.
    const probe = assetUrl(bundle) + '?offline-origin-probe=';
    assert.equal(await originStatus(probe + 'before'), 200, 'Origin must serve the archive before stopping');
    await stopOrigin();
    await assert.rejects(originStatus(probe + 'after'), {code: 'ECONNREFUSED'},
      'Independent, uncached network request must fail because the origin stopped');
    await saved.setOffline(true);
    const offlinePage = await saved.newPage();
    await offlinePage.goto(url + '#/linux');
    await offlinePage.waitForFunction(() => !!navigator.serviceWorker.controller);
    console.log('Origin independently refused connection; fresh page navigator.onLine=' +
      await offlinePage.evaluate(() => navigator.onLine));
    await checkLinux(offlinePage, true);
    await downloadExact(offlinePage, link => link.tap());
    await checkRequested(offlinePage);
    await checkManual(offlinePage, true);
    await offlinePage.locator('#linux-nav').click();
    await checkLinux(offlinePage, true);
    await downloadExact(offlinePage, link => link.press('Enter'));
    await checkRequested(offlinePage);
    assert.equal(await offlinePage.evaluate(() => document.activeElement.id), 'linux-bundle');
    console.log('PASS actual refused-origin downloads by touch and keyboard, exact current-release bytes');

    // The archive was verified before disconnecting. Simulate later cache
    // corruption without changing its length; a successful GET alone is not
    // sufficient. Then evict it with the origin still unreachable. Neither
    // attempt may export wrong bytes or claim that a download was requested.
    const cacheName = `c-foundry:${url}:release-${release.id}`;
    const cacheKey = new URL(bundle, url).href;
    await offlinePage.evaluate(async ({cacheName, cacheKey}) => {
      const cache = await caches.open(cacheName);
      const response = await cache.match(cacheKey);
      if (!response) throw Error('Saved archive missing before corruption control');
      const bytes = new Uint8Array(await response.arrayBuffer());
      bytes[0] ^= 1;
      await cache.put(cacheKey, new Response(bytes, {headers: response.headers}));
    }, {cacheName, cacheKey});
    let unexpectedDownloads = 0;
    const unexpected = () => unexpectedDownloads++;
    offlinePage.on('download', unexpected);
    async function failedDownload() {
      await offlinePage.locator('#linux-bundle').press('Enter');
      await offlinePage.waitForFunction(() =>
        document.querySelector('#linux-bundle-status').textContent.includes('Could not download') &&
        !document.querySelector('#linux-bundle').hasAttribute('aria-disabled'));
      const message = await offlinePage.locator('#linux-bundle-status').textContent();
      assert.match(message, /Reconnect.*App status.*then try this link again/);
      assert.doesNotMatch(message, /Download requested/);
      assert.equal(await offlinePage.evaluate(() => document.activeElement.id), 'linux-bundle');
      assert.equal(unexpectedDownloads, 0, 'No download may be dispatched for unavailable/incorrect bytes');
      pinned(await offlinePage.locator('#linux-bundle').evaluate(el => el.href), url, release.id, bundle);
    }
    await failedDownload();
    const other = await differentBundle(expectedArchive, expectedManifest);
    const manifestKey = new URL(bundleManifest, url).href;
    await offlinePage.evaluate(async ({cacheName, entries}) => {
      const cache = await caches.open(cacheName);
      for (const [key, base64, type] of entries) {
        const bytes = Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
        await cache.put(key, new Response(bytes, {headers: {'Content-Type': type}}));
      }
    }, {cacheName, entries: [[cacheKey, other.archive.toString('base64'), 'application/gzip'],
      [manifestKey, other.manifest.toString('base64'), 'application/json']]});
    // Both cache records have been replaced by matching, internally valid
    // bytes from a distinct bundle. The saved release receipt is unchanged.
    // The current worker must reject each cached response independently.
    const staleStatuses = await offlinePage.evaluate(async urls =>
      Promise.all(urls.map(async href => (await fetch(href, {cache: 'no-store'})).status)),
    [assetUrl(bundle), assetUrl(bundleManifest)]);
    assert.deepEqual(staleStatuses, [503, 503]);
    await failedDownload();

    // Also exercise the independent page receipt against the precise cache
    // read behaviour of an older active worker (which served unverified
    // non-navigation cache hits). Return the real cached stale pair from
    // the fetch adapter just for these two pinned URLs; the actual link
    // handler must reject even a self-consistent successful response.
    await offlinePage.evaluate(({cacheName, urls, keys}) => {
      window.originalBundleFetch = window.fetch;
      window.fetch = async (input, options) => {
        const index = urls.indexOf(String(input));
        if (index === -1) return window.originalBundleFetch(input, options);
        return (await caches.open(cacheName)).match(keys[index]);
      };
    }, {cacheName, urls: [assetUrl(bundle), assetUrl(bundleManifest)], keys: [cacheKey, manifestKey]});
    try {
      const stale = await offlinePage.evaluate(async urls =>
        Promise.all(urls.map(async href => {
          const response = await fetch(href);
          const bytes = await response.arrayBuffer();
          const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
            byte => byte.toString(16).padStart(2, '0')).join('');
          return {status: response.status, bytes: bytes.byteLength, sha256};
        })), [assetUrl(bundle), assetUrl(bundleManifest)]);
      assert.deepEqual(stale, [{status: 200, bytes: other.archive.length, sha256: hash(other.archive)},
        {status: 200, bytes: other.manifest.length, sha256: hash(other.manifest)}]);
      await failedDownload();
    } finally {
      await offlinePage.evaluate(() => {
        window.fetch = window.originalBundleFetch;
        delete window.originalBundleFetch;
      });
    }
    console.log('PASS distinct self-consistent bundle pair refused by current worker and independently by running page receipt');

    // Leave the stale manifest present to exercise exact on-demand repair of
    // corruption alongside repair of the missing archive after reconnecting.
    assert.equal(await offlinePage.evaluate(async ({cacheName, cacheKey}) =>
      (await caches.open(cacheName)).delete(cacheKey), {cacheName, cacheKey}), true);
    await failedDownload();
    offlinePage.off('download', unexpected);
    await offlinePage.goto(url + '#/chapter/first-program/1');
    assert.match(await offlinePage.locator('#editor').inputValue(), /keep draft/);

    // Bring the same origin back. The link can now retrieve the missing
    // immutable asset and retry without a reload or replacing learner work.
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(Number(new URL(url).port), '127.0.0.1', () => {
        server.off('error', reject);
        resolve();
      });
    });
    originStop = null;
    await saved.setOffline(false);
    assert.equal(await originStatus(probe + 'reconnected'), 200);
    await offlinePage.locator('#linux-nav').click();
    await downloadExact(offlinePage, link => link.press('Enter'));
    await checkRequested(offlinePage);
    assert.equal(await offlinePage.evaluate(() => document.activeElement.id), 'linux-bundle');
    await checkLinux(offlinePage);
    await offlinePage.goto(url + '#/chapter/first-program/1');
    assert.match(await offlinePage.locator('#editor').inputValue(), /keep draft/);
    await saved.close();
    console.log('PASS production Linux source bundle/download and runtime licence, dynamic manual source/licence, exactly one release prefix, duplicate 404 control, actual offline downloads, corruption/eviction refusal, reconnect retry and preserved draft');
  } finally {
    await browser?.close();
    await stopOrigin();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
