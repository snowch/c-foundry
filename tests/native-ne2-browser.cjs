// Actual source-only editor/file ownership/viewport/offline checks, no guest.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),cases=require('./native-ne2-cases.json');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:850},hasTouch:true,acceptDownloads:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const editor=page.locator('#native-pilot-source'),run=page.locator('[data-native-run="current"]'),panel=page.locator('[data-native-pilot]');
  const files=new Map();
  for(const c of cases){
   const key=c.route.replace('/','-'),path='native/examples/'+key+'/main.c',original=fs.readFileSync(path,'utf8'),edited=original.replace(c.from,c.to);
   assert.notEqual(original,edited);files.set(path,edited);
   await page.goto(url+'#/chapter/'+c.route);await expect(editor).toHaveValue(original);await expect(run).toBeEnabled();
   assert.equal(await editor.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),c.selection,c.route+' intended edit');
   assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'native-pilot-source');
   await expect(panel.locator('[data-native-line]')).toContainText('Focus the source editor to make the change');
   await panel.locator('[data-native-locate]').click();assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'native-pilot-source');
   assert.equal(await editor.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),c.selection);
   await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);
   for(const width of [320,390,768,820,1440]){
    await page.setViewportSize({width,height:850});assert.ok(await panel.evaluate(el=>el.getBoundingClientRect().width<=innerWidth),c.route+' width '+width);
    assert.ok(await run.evaluate(el=>el.getBoundingClientRect().height>=44));
   }
   await editor.fill(edited);await expect(panel.locator('[data-native-draft]')).toContainText('Draft saved');
   const download=page.waitForEvent('download');await panel.locator('[data-native-download]').click();const actual=await download;
   assert.equal(actual.suggestedFilename(),path.replaceAll('/','__'));assert.equal(fs.readFileSync(await actual.path(),'utf8'),edited);
   if(c.route==='concurrent-storage/1'){const choice=panel.locator('[data-native-compiler]');await expect(choice).toHaveValue('gcc');await choice.selectOption('clang');await expect(choice).toHaveValue('clang');await expect(panel).toContainText('separate starter/current records');}
   if(c.route==='concurrent-storage/2'){
    const picker=panel.locator('[data-native-file]'),hpath='native/examples/'+key+'/queue.h',header=fs.readFileSync(hpath,'utf8'),changed=header.replace('WORK_CAP = 4','WORK_CAP = 3');files.set(hpath,changed);
    await picker.selectOption('queue.h');await expect(editor).toHaveValue(header);await expect(panel.locator('label[for="native-pilot-source"]')).toHaveText('Editable queue.h');
    assert.equal(await editor.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'4');
    await editor.fill(changed);await picker.selectOption('main.c');await expect(editor).toHaveValue(edited);
    await picker.selectOption('queue.h');await expect(editor).toHaveValue(changed);
   }
   if(c.route==='maintenance/2'){await expect(panel.locator('[data-native-artifact-history]')).toContainText('No retained run yet');await expect(panel.locator('[data-native-artifact-history]')).toContainText('four completed runs');await expect(panel.locator('[data-native-verify]')).toHaveCount(0);}
   console.log('PASS actual source-only NE2 '+c.route+' edit selection/draft/download/no guest');
  }
  for(const [path,expected] of files)assert.equal(await page.evaluate(async p=>(await browserLinux.pilotSource(p)).draft,path),expected);
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:180000});await page.locator('#app-status-close').click();
  await context.setOffline(true);await page.reload();
  for(const c of cases){await page.goto(url+'#/chapter/'+c.route);const path='native/examples/'+c.route.replace('/','-')+'/main.c';await expect(editor).toHaveValue(files.get(path));await expect(run).toBeEnabled();await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);if(c.route==='concurrent-storage/2'){await panel.locator('[data-native-file]').selectOption('queue.h');await expect(editor).toHaveValue(files.get('native/examples/concurrent-storage-2/queue.h'));}}
  assert.deepEqual(errors,[]);console.log('PASS nine exact saved offline source drafts, both 47.2 paths, no guest execution');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
