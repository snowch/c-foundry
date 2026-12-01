const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');
const {start} = require('./server.cjs');

async function main() {
 const {server, url} = await start({root: path.resolve('.build/site')});
 let browser;
 try {
  browser = await chromium.launch({
   headless: true,
   ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {}),
  });
  const context = await browser.newContext({viewport: {width: 390, height: 844}});
  let releaseBoot;
  const waitForRelease = new Promise(resolve => { releaseBoot = resolve; });
  await context.route('**/*', async route => {
   const target = route.request().url();
   if (!target.startsWith(url)) return route.abort();
   if (target.endsWith('/linux/runtime/parts.json')) await waitForRelease;
   return route.continue();
  });
  const page = await context.newPage();
  await page.goto(url + '#/linux');
  await page.locator('#linux-start').click();
  const guest = page.locator('#linux-terminal iframe');
  let frame = await guest.elementHandle().then(handle => handle.contentFrame());
  const input = frame.locator('#upload');
  await input.waitFor({state: 'attached'});
  assert.equal(await input.isDisabled(), true, 'Upload stays disabled while Linux boots');
  releaseBoot();
  await frame.waitForFunction(() => document.querySelector('#status').textContent === 'Linux is ready.', null, {timeout: 300000});
  assert.equal(await input.isEnabled(), true);
  const uploadDetails = frame.getByText('Upload and save files', {exact: true});
  await uploadDetails.press('Enter');
  assert.equal(await input.isVisible(), true);
  await uploadDetails.press('Tab');
  assert.equal(await input.evaluate(element => element === document.activeElement), true);

  let nextMarker = 0;
  async function sendGuest(command) {
   await page.evaluate(command => {
    document.querySelector('#linux-terminal iframe').contentWindow.postMessage({
     channel: 'foundry-linux', type: 'command', command,
    }, location.origin);
   }, command);
  }
  async function waitForMarker(marker) {
   await frame.waitForFunction(marker => foundryLinux.getTranscript().split(/\r?\n/).includes(marker), marker, {timeout: 30000});
  }
  async function guestCheck(command) {
   const marker = '__UPLOAD_CHECK_' + (++nextMarker) + '__';
   await sendGuest(command + " && printf '\\n%s\\n' " + marker);
   await waitForMarker(marker);
  }
  async function waitForUpload(message) {
   await frame.waitForFunction(message => {
    const input = document.querySelector('#upload');
    return !input.disabled && input.files.length === 0 && document.querySelector('#status').textContent === message;
   }, message, {timeout: 90000});
  }
  async function upload(files, message) {
   await input.setInputFiles(files);
   await waitForUpload(message);
  }
  const file = (name, bytes) => ({name, mimeType: 'application/octet-stream', buffer: Buffer.from(bytes)});
  const success = 'File uploaded to /root.';
  const pending = 'Uploading files to Linux…';
  const status = frame.locator('#status');
  async function requirePending(message) {
   assert.equal(await status.textContent(), message, 'Upload success requires the matching guest result');
   assert.equal(await input.isDisabled(), true, 'Only the pending upload owns the picker');
  }

  await guestCheck("printf keep > /root/upload-input.txt");
  const command = frame.locator('#terminal-command');
  await command.fill("printf '\\n__UPLOAD_FOREGROUND__\\n'; cat >> /root/upload-input.txt");
  await command.press('Enter');
  await waitForMarker('__UPLOAD_FOREGROUND__');
  await upload(file('foreground.txt', [66]), success);
  await frame.locator('#interrupt').click();
  await guestCheck("test \"$(od -An -tx1 /root/upload-input.txt | tr -d ' \\n')\" = 6b656570 && test \"$(cat /root/foreground.txt)\" = B");

  const xterm = frame.locator('.xterm-helper-textarea');
  await xterm.pressSequentially("printf '\\n__UPLOAD_TYPED_LINE__\\n'");
  await upload(file('typed.txt', [67]), success);
  await xterm.press('Enter');
  await waitForMarker('__UPLOAD_TYPED_LINE__');
  await guestCheck('test "$(cat /root/typed.txt)" = C');

  const worker = "$(pgrep -f '^python3 /usr/local/lib/foundry/upload_worker.py$')";
  await guestCheck("kill -STOP " + worker);
  await input.setInputFiles(file('held.txt', [68]));
  await frame.waitForFunction(pending => document.querySelector('#status').textContent === pending, pending);
  await requirePending(pending);
  await status.evaluate((element, success) => { element.textContent = success; }, success);
  await assert.rejects(requirePending(pending), /Upload success requires the matching guest result/);
  await status.evaluate((element, pending) => { element.textContent = pending; }, pending);
  await guestCheck("set -- /exchange/foundry-upload-*.request; test \"$#\" = 1 && test -f \"$1\" && " +
   "test ! -e /root/held.txt && for earlier in /exchange/foundry-upload-*.result; do " +
   "grep -q '\"status\": \"ok\"' \"$earlier\" && cp \"$earlier\" \"\${1%.request}.result\" && break; done && " +
   "test -s \"\${1%.request}.result\"");
  await frame.evaluate(() => {
   window.uploadTestDateNow = Date.now;
   Date.now = () => window.uploadTestDateNow() + 61000;
  });
  const delayed = 'Linux is still confirming /root/held.txt. Wait for the result or stop this Linux session to cancel.';
  await frame.waitForFunction(delayed => document.querySelector('#status').textContent === delayed, delayed);
  await requirePending(delayed);
  await frame.evaluate(() => { Date.now = window.uploadTestDateNow; });
  await guestCheck("kill -CONT " + worker);
  await waitForUpload(success);
  await guestCheck('test "$(cat /root/held.txt)" = D');

  await sendGuest('man 3 printf');
  await frame.locator('#quit-pager').waitFor({state: 'visible'});
  assert.equal(await input.isDisabled(), true);
  await frame.locator('#quit-pager').click();
  await frame.locator('#quit-pager').waitFor({state: 'hidden'});
  assert.equal(await input.isEnabled(), true);

  const exactBytes = "test \"$(od -An -tx1 /root/same.txt | tr -d ' \\n')\"";
  await upload(file('same.txt', [0, 255, 10]), 'File uploaded to /root.');
  await guestCheck(exactBytes + ' = 00ff0a && chmod 640 /root/same.txt');
  await context.setOffline(true);
  await upload(file('same.txt', [17, 0, 128]), 'File uploaded to /root.');
  await guestCheck(exactBytes + ' = 110080 && test "$(stat -c %a /root/same.txt)" = 640');

  await guestCheck("mkdir -p /root/occupied.txt/upload-3 && printf keep > /root/occupied.txt/upload-3/prior");
  await upload(file('occupied.txt', [1]), 'Could not upload /root/occupied.txt. Check the destination in Linux.');
  await upload([file('first.txt', [66]), file('occupied.txt', [3])],
   'Uploaded to /root: first.txt. Could not upload /root/occupied.txt. Check the destination in Linux.');
  await guestCheck("test \"$(cat /root/first.txt)\" = B && test \"$(cat /root/occupied.txt/upload-3/prior)\" = keep && " +
   "test \"$(ls -A /root/occupied.txt)\" = upload-3 && test \"$(ls -A /root/occupied.txt/upload-3)\" = prior");
  await guestCheck("ln -s /root/first.txt /root/linked.txt");
  await upload(file('linked.txt', [7]), 'Could not upload /root/linked.txt. Check the destination in Linux.');
  await guestCheck("test -L /root/linked.txt && test \"$(cat /root/first.txt)\" = B");

  await guestCheck("kill -STOP " + worker);
  await input.setInputFiles(file('cancelled.txt', [5]));
  await frame.waitForFunction(pending => document.querySelector('#status').textContent === pending, pending);
  await requirePending(pending);
  await guestCheck("set -- /exchange/foundry-upload-*.request; test \"$#\" = 1 && test -f \"$1\" && test ! -e /root/cancelled.txt");
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#linux-stop').click();
  await guest.waitFor({state: 'detached'});
  await context.setOffline(false);
  await page.locator('#linux-start').click();
  frame = await guest.elementHandle().then(handle => handle.contentFrame());
  await frame.waitForFunction(() => document.querySelector('#status').textContent === 'Linux is ready.', null, {timeout: 300000});
  await guestCheck('test ! -e /root/cancelled.txt');
  console.log('PASS Browser Linux upload readiness, foreground and typed input isolation, delayed and stale results, manual access, offline copy, partial batch and session cancellation');
 } finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
 }
}

main().catch(error => {
 console.error(error);
 process.exitCode = 1;
});
