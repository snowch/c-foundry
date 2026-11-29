const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/workspace');await expect(page.locator('#ws-run')).toBeEnabled();
  const command=page.locator('#ws-command'),status=page.locator('#ws-status'),output=page.locator('#ws-output');
  async function run(text,expected){await command.fill(text);await page.locator('#ws-run').click();await expect(status).toContainText(expected,{timeout:120000});await expect(page.locator('#ws-run')).toBeEnabled({timeout:120000});}
  async function select(name,p=page){await p.locator('#ws-files button').filter({hasText:new RegExp('^'+name.replace('.','\\.')+' ·')}).click();}
  async function downloadText(p=page){const download=p.waitForEvent('download');await p.locator('#ws-download').click();const stream=await (await download).createReadStream(),chunks=[];for await(const chunk of stream)chunks.push(chunk);return Buffer.concat(chunks).toString('utf8');}
  for(const theme of ['light','dark'])for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,width+' '+theme);
  }
  await run('cc hello.c -o hello','Built hello');await run('./hello Ada','Exited with status 0');await expect(output).toContainText('Hello, Ada!');
  await select('hello.c');const original=await page.locator('#ws-text').inputValue(),draft='#include <stdio.h>\nint main(void){puts("Edited workspace");return 0;}\n';
  await page.locator('#ws-text').fill(draft);await expect(status).toContainText('File edits not yet saved');
  assert.equal(await downloadText(),draft,'Download must export current unsaved bytes, not earlier saved bytes');
  await expect(status).toContainText('File edits not yet saved');
  await page.locator('#ws-reload').click();await expect(page.locator('#ws-storage')).toContainText('Saved files reloaded');await select('hello.c');await expect(page.locator('#ws-text')).toHaveValue(original);
  // Hold the actual IndexedDB transaction's completion callback, not its commit.
  await page.evaluate(()=>{
   const original=IDBDatabase.prototype.transaction;
   IDBDatabase.prototype.transaction=function(...args){const tx=original.apply(this,args);if(window.__delayWorkspaceSave&&args[1]==='readwrite'){window.__delayWorkspaceSave=false;Object.defineProperty(tx,'oncomplete',{configurable:true,set(handler){tx.addEventListener('complete',event=>{window.__finishWorkspaceSave=()=>handler.call(tx,event);});}});}return tx;};
   window.__delayWorkspaceSave=true;
  });
  await page.locator('#ws-text').fill(draft);await page.locator('#ws-save').click();await page.waitForFunction(()=>typeof window.__finishWorkspaceSave==='function');
  await expect(page.locator('#ws-text')).toBeDisabled();await expect(page.locator('#ws-save')).toBeDisabled();await expect(page.locator('#ws-close-file')).toBeDisabled();await expect(page.locator('#ws-run')).toBeDisabled();await expect(page.locator('#ws-download')).toBeEnabled();await expect(status).toHaveText('Saving file edits…');
  await page.keyboard.type('not accepted while disabled');await expect(page.locator('#ws-text')).toHaveValue(draft);
  const later=draft.replace('Edited workspace','Edited workspace later');
  await page.evaluate(text=>{const editor=document.querySelector('#ws-text');editor.value=text;editor.dispatchEvent(new Event('input'));},later);
  const stored=await page.evaluate(()=>new Promise((resolve,reject)=>{const req=indexedDB.open('c-foundry-workspace',1);req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,read=db.transaction('state').objectStore('state').get('workspace');read.onsuccess=()=>{resolve(new TextDecoder().decode(read.result.files.find(f=>f.name==='hello.c').data));db.close();};};}));assert.equal(stored,draft);
  await page.evaluate(()=>window.__finishWorkspaceSave());await expect(page.locator('#ws-text')).toBeEnabled();await expect(status).toContainText('Newer file edits are not yet saved');await expect(page.locator('#ws-text')).toHaveValue(later);assert.equal(await downloadText(),later);
  assert.match(await page.evaluate(()=>{try{commandWorkspace.saveForRestart();return '';}catch(e){return e.message;}}),/save or export/);
  await page.locator('#ws-save').click();await expect(status).toContainText('File updated and saved in this browser');
  await run('cc hello.c -o hello','Built hello');await run('./hello','Exited with status 0');await expect(output).toContainText('Edited workspace later');
  // A separately opened tab must not replace a newer saved workspace.
  const second=await context.newPage();second.on('dialog',d=>d.accept());await second.goto(url+'#/workspace');await expect(second.locator('#ws-run')).toBeEnabled();await select('hello.c',second);
  await select('hello.c');const newer=draft.replace('Edited workspace','Newer saved');await page.locator('#ws-text').fill(newer);await page.locator('#ws-save').click();await expect(status).toContainText('File updated and saved');
  const conflicting=draft.replace('Edited workspace','Conflicting session');await second.locator('#ws-text').fill(conflicting);await second.locator('#ws-save').click();await expect(second.locator('#ws-storage')).toContainText('another tab saved newer files');await expect(second.locator('#ws-status')).toContainText('File updated in this session');assert.equal(await downloadText(second),conflicting);
  await second.locator('#ws-reload').click();await expect(second.locator('#ws-storage')).toContainText('Saved files reloaded');await select('hello.c',second);await expect(second.locator('#ws-text')).toHaveValue(newer);await second.close();
  await page.locator('#ws-close-file').click();
  await run('tinydb people.db','Exited with status 0');await expect(command).toHaveAttribute('aria-label','Command · TinyDB people.db');
  await run("INSERT INTO people VALUES (1, 'Mina', 90);",'Exited with status 0');await run('SELECT * FROM people;','Exited with status 0');await expect(output).toContainText('1 | Mina | 90');await page.locator('#ws-leave').click();await expect(command).toHaveAttribute('aria-label','Command');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await page.reload();await expect(page.locator('#ws-run')).toBeEnabled();await select('hello.c');await expect(page.locator('#ws-text')).toHaveValue(newer);assert.equal(await downloadText(),newer);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual workspace original/edited C, exact unsaved export, cross-tab recovery, TinyDB accessible prompt and offline saved files');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
