const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {get} = require('node:http');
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
    // Direct hash load, and a separate home-to-Linux route transition.
    const direct = await online.newPage();
    await direct.goto(url + '#/linux');
    await checkLinux(direct);
    const downloaded = direct.waitForEvent('download');
    await direct.locator('#linux-bundle').click();
    const download = await downloaded;
    assert.equal(download.suggestedFilename(), 'c-foundry-browser.tar.gz');
    assert.deepEqual(await fs.readFile(await download.path()), expectedArchive);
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
    const saved = await browser.newContext({viewport: {width: 390, height: 844}});
    const page = await saved.newPage();
    await page.goto(url + '#/chapter/first-program/1');
    await page.locator('#editor').fill('#include <stdio.h>\nint main(void){puts("keep draft");return 0;}\n');
    await page.locator('#app-status-open').click();
    await page.locator('#download-update').click();
    await page.waitForFunction(() => document.querySelector('#version-status').textContent.includes('Downloaded and ready'),
      null, {timeout: 120000});
    await page.locator('#app-status-close').click();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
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
    await checkManual(offlinePage, true);
    await offlinePage.locator('#linux-nav').click();
    await checkLinux(offlinePage, true);
    await offlinePage.goto(url + '#/chapter/first-program/1');
    assert.match(await offlinePage.locator('#editor').inputValue(), /keep draft/);
    await saved.close();
    console.log('PASS production Linux source bundle/download and runtime licence, dynamic manual source/licence, exactly one release prefix, duplicate 404 control, current offline bytes and preserved draft');
  } finally {
    await browser?.close();
    await stopOrigin();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
