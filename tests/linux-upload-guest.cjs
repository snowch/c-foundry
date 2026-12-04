const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const {randomBytes} = require('node:crypto');
const {chromium} = require('playwright');
const {start} = require('./server.cjs');

// Only complete physical lines can be evidence. The shell echoes the
// command and may wrap exactly at a success-marker boundary.
function readGuestExit({begin, end, transcript = globalThis.foundryLinux.getTranscript()}) {
 const lines = transcript.split('\n').slice(0, -1).map(line => line.endsWith('\r') ? line.slice(0, -1) : line);
 const first = lines.indexOf(begin);
 if (first < 0) return false;
 if (lines.indexOf(begin, first + 1) !== -1) return {error: 'Duplicate upload check begin'};
 const exits = lines.slice(first + 1).filter(line => line.startsWith(end));
 if (!exits.length) return false;
 if (exits.length !== 1 || !/^\d+$/.test(exits[0].slice(end.length)) || Number(exits[0].slice(end.length)) > 255) return {error: 'Invalid upload check exit'};
 return {status: Number(exits[0].slice(end.length))};
}
function markerParts(label, nonce = randomBytes(16).toString('hex')) {
 const prefix = '__UPLOAD_' + label + '_';
 return {prefix, nonce, marker: prefix + nonce};
}
function stageCommand(command, nonce) {
 const {prefix, nonce: token, marker} = markerParts('CHECK', nonce);
 const begin = marker + ':BEGIN', end = marker + ':EXIT:';
 const script = `printf '\\n%s%s\\n' '${prefix}' '${token}:BEGIN'; (${command}); result=$?; printf '\\n%s%s%s\\n' '${prefix}' '${token}:EXIT:' "$result"`;
 assert.ok(!script.includes(begin) && !script.includes(end));
 return {begin, end, script};
}
function assertGuestExit(result) {
 assert.ok(result && !result.error, result?.error || 'Missing current upload check exit');
 assert.equal(result.status, 0, 'Guest upload byte/absence assertion exited nonzero');
}
function checkOracle() {
 const {begin, end, script} = stageCommand('test bytes = expected', '0123456789abcdef0123456789abcdef');
 const parse = transcript => readGuestExit({begin, end, transcript});
 // Exact class of old wrapped shell echo reproduced in #116; old wait
 // accepts the echoed marker without execution or a terminating newline.
 const old = 'foundry:~# test bytes = expected && printf \r\r\n__UPLOAD_CHECK_1__';
 assert.ok(old.split(/\r?\n/).includes('__UPLOAD_CHECK_1__'));
 assert.equal(parse(old), false);
 assert.equal(parse(script+'\r\n'), false);
 assert.equal(parse(begin+'\r\n'+end+'0'), false);
 const stale = stageCommand('true', '11111111111111111111111111111111');
 assert.equal(parse(stale.begin+'\r\n'+stale.end+'0\r\n'), false);
 assert.throws(()=>assertGuestExit(parse(begin+'\r\n'+end+'1\r\n')), /exited nonzero/);
 assert.throws(()=>assertGuestExit(parse(stale.begin+'\r\n'+stale.end+'0\r\n'+begin+'\r\n'+end+'1\r\n')), /exited nonzero/);
 assertGuestExit(parse(begin+'\r\n'+end+'0\r\n'));
 console.log('PASS upload check oracle rejects wrapped/partial echoes, stale invocation and nonzero byte assertion');
}

async function main() {
 checkOracle();
 const {server, url} = await start({root: path.resolve('.build/site')});
 let browser, archiveDir;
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

  async function sendGuest(command) {
   await page.evaluate(command => {
    document.querySelector('#linux-terminal iframe').contentWindow.postMessage({
     channel: 'foundry-linux', type: 'command', command,
    }, location.origin);
   }, command);
  }
  async function waitForMarker(marker) {
   await frame.waitForFunction(marker => foundryLinux.getTranscript().split('\n').slice(0,-1).some(line => line.replace(/\r$/,'') === marker), marker, {timeout: 30000});
  }
  async function guestCheck(command) {
   const {begin, end, script} = stageCommand(command);
   await sendGuest(script);
   try {
    const handle = await frame.waitForFunction(readGuestExit, {begin,end}, {timeout:30000,polling:250});
    const result = await handle.jsonValue();await handle.dispose();
    assertGuestExit(result);
   } catch (error) {
    console.error('Upload assertion diagnostic:',JSON.stringify(await frame.evaluate(()=>foundryLinux.getTranscript().slice(-6000))));
    throw error;
   }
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
  const foreground = markerParts('FOREGROUND');
  await command.fill(`printf '\\n%s%s\\n' '${foreground.prefix}' '${foreground.nonce}'; cat >> /root/upload-input.txt`);
  await command.press('Enter');
  await waitForMarker(foreground.marker);
  await upload(file('foreground.txt', [66]), success);
  await frame.locator('#interrupt').click();
  await guestCheck("test \"$(od -An -tx1 /root/upload-input.txt | tr -d ' \\n')\" = 6b656570 && test \"$(cat /root/foreground.txt)\" = B");

  const xterm = frame.locator('.xterm-helper-textarea');
  const typed = markerParts('TYPED_LINE');
  await xterm.pressSequentially(`printf '\\n%s%s\\n' '${typed.prefix}' '${typed.nonce}'`);
  await upload(file('typed.txt', [67]), success);
  await xterm.press('Enter');
  await waitForMarker(typed.marker);
  await guestCheck('test "$(cat /root/typed.txt)" = C');
  await assert.rejects(guestCheck('test "$(cat /root/typed.txt)" = WRONG'), /exited nonzero/);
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

  // Actual learner-owned binary and edited C bytes, not an inferred
  // success from a download event. Only read named members on the host;
  // never extract an archive onto the host filesystem.
  const markerBytes = Buffer.from([65,0,66,255,10]);
  const editedBytes = Buffer.from('#include <stdio.h>\nint main(void){puts("archive proof");return 0;}\n');
  await upload(file('archive-marker.bin', markerBytes), success);
  await upload(file('archive-example.c', editedBytes), success);
  await guestCheck('cp /root/archive-marker.bin /root/work/c-foundry/archive-marker.bin && cp /root/archive-example.c /root/work/c-foundry/archive-example.c');
  archiveDir = await fs.mkdtemp(path.join(os.tmpdir(), 'foundry-upload-archive-'));
  const savedPath = path.join(archiveDir, 'c-foundry-work.tar.gz');
  const downloaded = page.waitForEvent('download', {timeout: 90000});
  await page.locator('[data-linux-copy="linux-save"]').click();
  const save = await downloaded;
  assert.equal(save.suggestedFilename(), 'c-foundry-work.tar.gz');
  await save.saveAs(savedPath);
  const readMember = name => execFileSync('python3', ['-c',
   'import sys,tarfile; a=tarfile.open(sys.argv[1],"r:gz"); m=a.getmember(sys.argv[2]); assert m.isfile(); sys.stdout.buffer.write(a.extractfile(m).read())',
   savedPath, 'c-foundry/' + name]);
  assert.deepEqual(readMember('archive-marker.bin'), markerBytes);
  assert.deepEqual(readMember('archive-example.c'), editedBytes);
  const wrong = Buffer.from(markerBytes); wrong[1] = 1;
  assert.throws(() => assert.deepEqual(readMember('archive-marker.bin'), wrong), {code:'ERR_ASSERTION'});
  console.log('PASS actual downloaded work archive: independent binary and edited-C member bytes, wrong-byte negative control');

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
  await guestCheck('test ! -e /root/cancelled.txt && test ! -e /root/work/c-foundry/archive-marker.bin && test ! -e /root/work/c-foundry/archive-example.c');
  // Test cancelled restoration while fresh guest work exists; a confirm
  // is the only authorization to replace these isolated scratch files.
  const freshInput = frame.locator('#upload');
  await frame.getByText('Upload and save files', {exact: true}).press('Enter');
  assert.equal(await freshInput.isVisible(), true);
  await freshInput.setInputFiles(savedPath);
  await waitForUpload(success);
  await guestCheck('test -s /root/c-foundry-work.tar.gz && printf keep > /root/work/c-foundry/archive-marker.bin && printf draft > /root/work/c-foundry/archive-example.c');
  await page.locator('#linux-view .linux-backup > details > summary').click();
  async function restoreWithDecision(confirmed) {
   let matched = false;
   page.once('dialog', dialog => {
    matched = dialog.type() === 'confirm' && dialog.message().includes('Restore the uploaded work archive?');
    return confirmed && matched ? dialog.accept() : dialog.dismiss();
   });
   await page.locator('[data-linux-copy="linux-restore"]').click();
   assert.equal(matched, true, 'Restore must ask for explicit confirmation');
  }
  await restoreWithDecision(false);
  await guestCheck('test "$(cat /root/work/c-foundry/archive-marker.bin)" = keep && test "$(cat /root/work/c-foundry/archive-example.c)" = draft');
  await restoreWithDecision(true);
  const digest = bytes => require('node:crypto').createHash('sha256').update(bytes).digest('hex');
  await guestCheck("sha256sum /root/work/c-foundry/archive-marker.bin | grep -q '^" + digest(markerBytes) + " ' && sha256sum /root/work/c-foundry/archive-example.c | grep -q '^" + digest(editedBytes) + " '");
  console.log('PASS fresh guest confirmed restore: cancelled restore preserved existing scratch work; actual binary and edited-C bytes restored');
  console.log('PASS Browser Linux upload readiness, foreground and typed input isolation, delayed and stale results, manual access, offline copy, partial batch and session cancellation');
 } finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
  if (archiveDir) await fs.rm(archiveDir, {recursive: true, force: true});
 }
}

main().catch(error => {
 console.error(error);
 process.exitCode = 1;
});
