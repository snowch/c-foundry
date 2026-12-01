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
  const frame = await page.locator('#linux-terminal iframe').elementHandle().then(handle => handle.contentFrame());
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
  async function guestCheck(command) {
   const marker = '__UPLOAD_CHECK_' + (++nextMarker) + '__';
   await page.evaluate(({command, marker}) => {
    document.querySelector('#linux-terminal iframe').contentWindow.postMessage({
     channel: 'foundry-linux', type: 'command',
     command: command + " && printf '\\n%s\\n' " + marker,
    }, location.origin);
   }, {command, marker});
   await frame.waitForFunction(marker => foundryLinux.getTranscript().split(/\r?\n/).includes(marker), marker, {timeout: 30000});
  }
  async function upload(files, message) {
   await input.setInputFiles(files);
   await frame.waitForFunction(message => {
    const input = document.querySelector('#upload');
    return !input.disabled && input.files.length === 0 && document.querySelector('#status').textContent === message;
   }, message, {timeout: 90000});
  }
  const file = (name, bytes) => ({name, mimeType: 'application/octet-stream', buffer: Buffer.from(bytes)});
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
  console.log('PASS Browser Linux upload readiness, keyboard access, offline copy and reselection, occupied destinations and partial batch');
 } finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
 }
}

main().catch(error => {
 console.error(error);
 process.exitCode = 1;
});
