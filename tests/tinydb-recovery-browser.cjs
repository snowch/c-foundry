const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium, expect } = require('playwright/test');
const { start } = require('./server.cjs');

async function verifyRecovery() {
 const { server, url } = await start({ root: '.build/site' });
 const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH ||
   (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath())
 });
 try {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url + '#/part/6');
  const entry = page.getByRole('link', { name: 'Continue your TinyDB project', exact: true });
  await entry.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL('**/#/capstone');
  const checkpoint = page.locator('[aria-labelledby="tinydb-checkpoint-seven"]');
  const reveal = checkpoint.getByText('Compare the four replay predictions', { exact: true });
  const table = checkpoint.getByRole('table', { name: 'Committed rows at selected byte prefixes' });
  for (const width of [320, 390, 820, 1440]) {
   for (const theme of ['light', 'dark']) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(value => document.documentElement.dataset.theme = value, theme);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await expect(table).toBeHidden();
    await reveal.focus();
    await reveal.press('Enter');
    await expect(table).toBeVisible();
    await reveal.tap();
    await expect(table).toBeHidden();
   }
  }
  await reveal.click();
  assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows =>
   rows.map(row => [...row.cells].map(cell => cell.textContent))), [
   ['30', 'Short tail', '0', '19', '1/90, 7/80'],
   ['34', 'OK', '1', '34', '1/91, 7/80, 42/70'],
   ['44', 'Open transaction', '1', '44', '1/91, 7/80, 42/70'],
   ['46', 'Short tail', '1', '44', '1/91, 7/80, 42/70'],
  ]);
  const transfer = checkpoint.getByText('Compare the new transaction prediction', { exact: true });
  const answer = checkpoint.getByText('Before COMMIT, the two base rows', { exact: false });
  await expect(answer).toBeHidden();
  await transfer.click();
  await expect(answer).toContainText('only 7, Bo, 81 is visible');
  await expect(answer).toContainText('prior table and result fields');

  const commands = await checkpoint.locator('pre').allTextContents();
  for (const module of ['table', 'query', 'persistence', 'pager', 'index', 'planner', 'recovery']) {
   assert.ok(commands.some(text => text.includes('export_file ~/work/c-foundry/native/projects/tinydb/' + module + '.c')));
  }
  await checkpoint.getByRole('link', { name: 'byte-prefix replay' }).click();
  await page.waitForURL('**/#/chapter/recovery/5');
  await expect(page.locator('.topic-content')).toContainText('lengths 30, 34, 44 and 46');
  await page.goBack();

  await checkpoint.getByRole('link', { name: 'Browser Linux' }).click();
  const source = 'native/projects/tinydb/recovery.c';
  const tools = page.locator('#linux-source-tools');
  const select = page.locator('#linux-source-file');
  const editor = page.locator('#linux-source-code');
  const openSource = async () => {
   await page.waitForURL('**/#/linux/recovery/make%20project%20PROJECT%3Dtinydb-recovery');
   await expect(page.locator('#linux-context')).toContainText('Chapter 29:');
   await expect(page.locator('#linux-command')).toHaveText('make project PROJECT=tinydb-recovery');
   if (!await tools.evaluate(details => details.open)) await tools.locator(':scope > summary').click();
   await expect(select).toHaveValue(source);
  };
  await openSource();
  const starter = fs.readFileSync(source, 'utf8');
  await expect(editor).toHaveValue(starter);
  const draft = starter + '\n/* isolated recovery draft */\n';
  await editor.fill(draft);
  const download = page.waitForEvent('download');
  await page.locator('#linux-source-download').click();
  assert.equal(fs.readFileSync(await (await download).path(), 'utf8'), draft);

  await page.goto(url + '#/capstone');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 120000 });
  await page.locator('#app-status-open').click();
  await page.locator('#download-update').click();
  await expect(page.locator('#version-status')).toContainText('Downloaded and ready', { timeout: 120000 });
  await page.locator('#app-status-close').click();
  await context.setOffline(true);
  await page.reload();
  await expect(checkpoint).toBeVisible();
  if (!await table.isVisible()) await reveal.click();
  await expect(table).toBeVisible();
  await checkpoint.getByRole('link', { name: 'Browser Linux' }).click();
  await openSource();
  await expect(editor).toHaveValue(draft);
  assert.deepEqual(errors, []);
  await context.close();
  console.log('PASS checkpoint 7 actual routes, literal and transfer predictions, keyboard/touch, offline draft and exact export');
 } finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
 }
}

module.exports = verifyRecovery;
if (require.main === module) {
 verifyRecovery().catch(error => {
  console.error(error);
  process.exitCode = 1;
 });
}
