const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const sourcePath='native/examples/threads-1/main.c',otherPath='native/examples/coordination-1/main.c',sourceKey='c-foundry-linux-source:'+sourcePath;
const route=(url,chapter,command)=>url+'#/linux/'+chapter+'/'+encodeURIComponent(command);
async function verifyLinuxSource(){
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
  const failures=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:'block',hasTouch:true}),page=await failures.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));let mode='unavailable';
  await page.route('**/assets/browser-linux-sources.json',async r=>mode==='unavailable'?r.fulfill({status:503,body:'unavailable'}):mode==='invalid'?r.fulfill({contentType:'application/json',body:'{"format":1,"files":null}'}):r.continue());
  const edit=page.locator('#linux-source-code'),select=page.locator('#linux-source-file'),status=page.locator('#linux-source-status'),tools=page.locator('#linux-source-tools'),retry=page.locator('#linux-source-retry'),picker=page.locator('#linux-source-import-file');
  await page.goto(route(url,'threads','make example EXAMPLE=threads-1'));
  await tools.locator(':scope > summary').click();await expect(status).toContainText('Could not load');await expect(edit).toBeDisabled();await expect(retry).toBeVisible();
  mode='invalid';await retry.click();await expect(status).toContainText('Could not load');await expect(edit).toBeDisabled();
  mode='valid';await retry.click();await expect(select).toHaveValue(sourcePath);await expect(retry).toBeHidden();
  const original=fs.readFileSync(sourcePath,'utf8'),other=fs.readFileSync(otherPath,'utf8');assert.equal(await edit.inputValue(),original);
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await edit.focus();await page.keyboard.press('Tab');await expect(page.locator('#linux-source-download')).toBeFocused();
   await edit.focus();await page.keyboard.press('Shift+Tab');await expect(select).toBeFocused();
   assert.equal(await edit.inputValue(),original);
  }
  // Real UTF-8 import with BOM, CRLF and non-ASCII bytes; storage failure is scoped.
  const raw=Buffer.from('\uFEFF'+original.replaceAll('\n','\r\n')+'// café 漢字\r\n','utf8');
  const file={name:'edited.c',mimeType:'text/plain',buffer:raw};
  await page.evaluate(k=>{window.originalStorageSet=Storage.prototype.setItem;Storage.prototype.setItem=function(name,value){if(name===k)throw Error('write blocked');return window.originalStorageSet.call(this,name,value);};},sourceKey);
  await picker.setInputFiles(file);await expect(status).toContainText('session only');await expect(status).toContainText('Guest file unchanged');
  const downloaded=page.waitForEvent('download');await page.locator('#linux-source-download').tap();assert.deepEqual(fs.readFileSync(await (await downloaded).path()),raw);
  assert.equal(await page.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});dispatchEvent(e);return e.defaultPrevented;}),true);
  await select.selectOption(otherPath);assert.equal(await edit.inputValue(),other);await select.selectOption(sourcePath);await expect(status).toContainText('session only');
  await page.evaluate(()=>Storage.prototype.setItem=window.originalStorageSet);
  await picker.setInputFiles(file);await expect(status).toContainText('saved it in this browser');
  const saved=await edit.inputValue();
  for(const [item,warning] of [
   [{name:'bad.bin',mimeType:'application/octet-stream',buffer:Buffer.from('invalid')},'Choose a .c, .h or .txt'],
   [{name:'huge.c',mimeType:'text/plain',buffer:Buffer.alloc(1048577,65)},'up to 1 MB'],
   [{name:'bad.c',mimeType:'text/plain',buffer:Buffer.from([255])},'valid UTF-8']]){
   await picker.setInputFiles(item);await expect(status).toContainText(warning);assert.equal(await edit.inputValue(),saved);
  }
  await page.evaluate(()=>{window.originalRead=FileReader.prototype.readAsArrayBuffer;FileReader.prototype.readAsArrayBuffer=function(file){setTimeout(()=>window.originalRead.call(this,file),800);};});
  await picker.setInputFiles({name:'late.c',mimeType:'text/plain',buffer:Buffer.from('late')});await select.selectOption(otherPath);await select.selectOption(sourcePath);
  await expect(status).toContainText('Source selection changed');assert.equal(await edit.inputValue(),saved);
  await page.evaluate(()=>FileReader.prototype.readAsArrayBuffer=window.originalRead);
  await page.evaluate(k=>{window.originalStorageRemove=Storage.prototype.removeItem;Storage.prototype.removeItem=function(name){if(name===k)throw Error('remove blocked');return window.originalStorageRemove.call(this,name);};},sourceKey);
  page.once('dialog',d=>d.accept());await page.locator('#linux-source-reset').tap();await expect(status).toContainText('Could not reset');assert.equal(await edit.inputValue(),saved);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),sourceKey),raw.toString('utf8'));
  await page.reload();if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();await expect(select).toHaveValue(sourcePath);assert.equal(await edit.inputValue(),saved);
  page.once('dialog',d=>d.dismiss());await page.locator('#linux-source-reset').tap();await expect(status).toContainText('Reset cancelled');assert.equal(await edit.inputValue(),saved);
  page.once('dialog',d=>d.accept());await page.locator('#linux-source-reset').tap();await expect(status).toContainText('Original source restored');assert.equal(await edit.inputValue(),original);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),sourceKey),null);
  for(const [chapter,command,path] of [
   ['larger-programs','make project PROJECT=record-store','native/projects/record-store/store.c'],
   ['files-bytes','make project PROJECT=binary-record','native/projects/binary-record/record.c'],
   ['ship','make debug-lab LAB=tinydb','native/debugging/tinydb/main.c'],
   ['larger-programs','make example EXAMPLE=larger-programs-1','native/examples/larger-programs-1/main.c']]){
   await page.goto(route(url,chapter,command));if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
   await expect(select).toHaveValue(path);await expect(page.locator('#linux-command')).toHaveText(command);
  }
  assert.deepEqual(errors,[]);await failures.close();
  // Current-version offline source access and persisted draft, using normal SW.
  const context=await browser.newContext({viewport:{width:390,height:900}}),offline=await context.newPage();
  await offline.goto(route(url,'threads','make example EXAMPLE=threads-1'));await offline.locator('#linux-source-tools > summary').click();
  const offEditor=offline.locator('#linux-source-code');await expect(offline.locator('#linux-source-file')).toHaveValue(sourcePath);await offEditor.fill(original+'\n/* offline draft */\n');
  await offline.evaluate(()=>navigator.serviceWorker.ready);await offline.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await offline.locator('#app-status-open').click();
  await offline.locator('#download-update').click();
  await expect(offline.locator('#version-status')).toContainText('Downloaded and ready', {timeout:120000});
  await offline.locator('#app-status-close').click();
  await context.setOffline(true);await offline.reload();if(!await offline.locator('#linux-source-tools').evaluate(e=>e.open))await offline.locator('#linux-source-tools > summary').click();
  await expect(offEditor).toHaveValue(original+'\n/* offline draft */\n');await expect(offline.locator('#linux-source-status')).toContainText('Browser draft restored');
  await context.close();console.log('PASS actual Linux editor retry, focus, UTF-8 import/export, storage failure/reset, changed selection, exact launch context and current-version offline draft');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
}
module.exports=verifyLinuxSource;if(require.main===module)verifyLinuxSource().catch(e=>{console.error(e);process.exitCode=1});
