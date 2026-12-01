const assert = require('node:assert/strict');
const fs = require('node:fs');

// Exercise the real learner route and compare actual guest output and exit codes.
async function verifyFileEditor(page, url, frame) {
 await page.goto(url+'#/chapter/files-bytes/1');
 await page.locator('.native-example').getByRole('link',{name:/Open Browser Linux/}).tap();
 assert.match(await page.locator('#linux-command').textContent(),/^make example EXAMPLE=files-bytes-1 RUN_ONLY=1$/);
 assert.equal(await page.locator('#linux-return').getAttribute('href'),'#/chapter/files-bytes/1');
 if (!frame) {
  await page.locator('#linux-start').tap();
  const iframe = await page.locator('#linux-terminal iframe').elementHandle({timeout:120000});
  frame = await iframe.contentFrame();
  await frame.waitForFunction(() => !document.querySelector('#terminal-command')?.disabled &&
   typeof window.foundryLinux?.getTranscript === 'function' && window.foundryLinux.getTranscript().includes('foundry:~# '),
   null, {timeout:300000});
 }
 assert.equal(await page.locator('#linux-terminal iframe').count(),1);
 const terminalCommand=frame.locator('#terminal-command');
 const editor=page.locator('#linux-source-code');
 const picker=page.locator('#linux-source-file');
 const starterPath='native/examples/files-bytes-1/main.c';
 const starter=fs.readFileSync(starterPath,'utf8');
 const originalRun=page.locator('[data-linux-copy="linux-command"]');
 const editedRun=page.locator('[data-linux-copy="linux-source-apply"]');

 async function sendLine(command){
  await terminalCommand.fill(command);
  await frame.locator('#send-command').tap();
 }

 async function runFileExample(phase, button, diagnostic){
  const begin='__FILE_EDITOR_BEGIN_'+phase+'__';
  const end='__FILE_EDITOR_EXIT_'+phase+'__';
  await sendLine('echo '+begin);
  await frame.waitForFunction(marker=>foundryLinux.getTranscript().includes('\n'+marker+'\r\nfoundry:~# '),begin);
  await button.tap();
  await frame.waitForFunction(({begin,diagnostic})=>{
   const text=foundryLinux.getTranscript().split('\n'+begin+'\r\n').at(-1);
   const start=text.indexOf('\r\n'+diagnostic+'\r\n');
   return start>=0&&text.indexOf('\r\nfoundry:~# ',start)>=0;
  },{begin,diagnostic},{timeout:90000});
  await sendLine('printf "\\n'+end+'=%s\\n" "$?"');
  await frame.waitForFunction(marker=>new RegExp('(?:^|[\\r\\n])'+marker+'=\\d+\\r?\\n').test(foundryLinux.getTranscript()),end);
  const transcript=await frame.evaluate(()=>foundryLinux.getTranscript());
  const output=transcript.split('\n'+begin+'\r\n').at(-1).replaceAll('\r','');
  const exit=Number(output.match(new RegExp('^'+end+'=(\\d+)$','m'))[1]);
  return {output,exit};
 }

 const original=await runFileExample('ORIGINAL',originalRun,'Ada');
 assert.equal(original.exit,0);
 assert.match(original.output,/^Ada$/m);
 const clangRun={tap:()=>sendLine('cd /root/work/c-foundry && make example EXAMPLE=files-bytes-1 RUN_ONLY=1 CC=clang')};
 const clangOriginal=await runFileExample('CLANG_ORIGINAL',clangRun,'Ada');
 assert.equal(clangOriginal.exit,0);assert.match(clangOriginal.output,/^Ada$/m);

 await page.locator('#linux-source-tools > summary').tap();
 await page.waitForFunction(path=>document.querySelector('#linux-source-file').value===path,starterPath);
 assert.equal(await editor.inputValue(),starter);

 // The restore action must only clear this source's browser draft.
 const otherPath='native/demos/counter.c';
 await picker.selectOption(otherPath);
 const unrelated=(await editor.inputValue())+'\n// unrelated draft stays here\n';
 await editor.fill(unrelated);
 await picker.selectOption(starterPath);
 const seek='fseek(file, 0, SEEK_SET)';
 assert.equal(starter.split(seek).length,2);
 await editor.fill(starter.replace(seek,'fseek(file, -1, SEEK_SET)'));
 const edited=await runFileExample('NEGATIVE_SEEK',editedRun,'Program exited with status 1');

 assert.notEqual(edited.exit,0);
 assert.match(edited.output,/^fseek: Invalid argument$/m);
 assert.match(edited.output,/^Program exited with status 1$/m);
 assert.doesNotMatch(edited.output,/^Ada$/m);
 const clangEdited=await runFileExample('CLANG_NEGATIVE_SEEK',clangRun,'Program exited with status 1');
 assert.notEqual(clangEdited.exit,0);assert.match(clangEdited.output,/^fseek: Invalid argument$/m);assert.doesNotMatch(clangEdited.output,/^Ada$/m);

 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#linux-source-reset').tap();
 assert.equal(await editor.inputValue(),starter);
 const restored=await runFileExample('RESTORED',editedRun,'Ada');
 assert.equal(restored.exit,0);
 assert.match(restored.output,/^Ada$/m);
 assert.doesNotMatch(restored.output,/^fseek:/m);
 async function assertUnrelatedDraft() {
  await picker.selectOption(otherPath);
  assert.equal(await editor.inputValue(),unrelated);
 }
 await assertUnrelatedDraft();
 await page.locator('#linux-return').tap();
 assert.equal(new URL(page.url()).hash,'#/chapter/files-bytes/1');
 console.log('PASS File I/O learner launch, original and edited GCC/Clang runs, guest exit, restore and unrelated draft');
 return { sendLine, assertUnrelatedDraft };
}
module.exports = verifyFileEditor;

if (require.main === module) {
 const { chromium } = require('playwright');
 const { start } = require('./server.cjs');
 (async () => {
  const { server, url } = await start({ root: '.build/site' });
  let browser;
  try {
   browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath())
   });
   const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true });
   const page = await context.newPage();
   await verifyFileEditor(page, url);
  } finally {
   await browser?.close();
   server.closeAllConnections();
   await new Promise(resolve => server.close(resolve));
  }
 })().catch(error => {
  console.error(error);
  process.exitCode = 1;
 });
}
